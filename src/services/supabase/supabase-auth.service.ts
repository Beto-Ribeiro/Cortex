import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import type { AuthService } from '@/services/contracts/auth.service';
import type { AuthSession, UserRole, UserStatus } from '@/types/domain.types';
import type { RegisterUserInput, RegisterUserResult } from '@/types/dto.types';
import { recordAuditLog } from './audit-logger';

interface ProfileAuthRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

function translateAuthError(message?: string): string {
  const raw = (message ?? '').trim();
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu endereço de e-mail antes de entrar. Verifique sua caixa de entrada.';
  }
  if (lower.includes('user already registered')) {
    return 'Este endereço de e-mail já está cadastrado.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve conter pelo menos 6 caracteres.';
  }
  if (lower.includes('user is banned')) {
    return 'Sua conta está suspensa. Entre em contato com a administração.';
  }
  if (lower.includes('rate limit') || lower.includes('for security purposes')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return raw || 'Não foi possível concluir a operação de autenticação.';
}

async function resolveSessionForUser(sbUser: SupabaseAuthUser | null): Promise<AuthSession | null> {
  if (!sbUser) return null;

  const supabase = getSupabaseClient();
  const { data: existingProfile, error } = await supabase
    .from('profiles')
    .select('id, name, email, role, status')
    .eq('id', sbUser.id)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Erro ao consultar perfil do usuário no banco de dados: ${error.message}`,
    );
  }

  let profile = existingProfile as ProfileAuthRow | null;

  if (!profile) {
    const fallbackName =
      (sbUser.user_metadata?.name as string | undefined)?.trim() ||
      sbUser.email?.split('@')[0] ||
      'Usuário Cortex';
    const metaRole = sbUser.user_metadata?.role;
    const safeRole: UserRole = metaRole === 'teacher' ? 'teacher' : 'student';
    const initials =
      fallbackName
        .replace(/\s+/g, '')
        .slice(0, 2)
        .toUpperCase() || 'CX';

    const { data: inserted, error: insertErr } = await supabase
      .from('profiles')
      .upsert({
        id: sbUser.id,
        name: fallbackName,
        email: (sbUser.email ?? '').toLowerCase(),
        role: safeRole,
        status: 'active',
        avatar_label: initials,
      })
      .select('id, name, email, role, status')
      .single();

    if (insertErr) {
      throw new Error(`Não foi possível inicializar o perfil do usuário: ${insertErr.message}`);
    }
    profile = inserted as ProfileAuthRow;
  }

  if (profile.status === 'suspended') {
    await supabase.auth.signOut();
    throw new Error('Sua conta está suspensa. Entre em contato com a administração.');
  }

  return {
    activeUserId: profile.id,
    email: profile.email || sbUser.email || '',
    role: profile.role,
    startedAt: new Date().toISOString(),
  };
}

export class SupabaseAuthService implements AuthService {
  private listeners = new Set<(session: AuthSession | null) => void>();
  private subscribed = false;
  private authEventSeq = 0;

  private ensureAuthListener(): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const supabase = getSupabaseClient();

    supabase.auth.onAuthStateChange((_event, session) => {
      const seq = ++this.authEventSeq;
      const sbUser = session?.user ?? null;
      // Deferir consulta ao banco fora do callback sincrono do GoTrue evita deadlock de lock interno
      setTimeout(() => {
        if (seq !== this.authEventSeq) return;
        void resolveSessionForUser(sbUser)
          .then((mapped) => {
            if (seq !== this.authEventSeq) return;
            for (const listener of this.listeners) {
              listener(mapped);
            }
          })
          .catch(() => {
            if (seq !== this.authEventSeq) return;
            for (const listener of this.listeners) {
              listener(null);
            }
          });
      }, 0);
    });
  }

  async getCurrentSession(): Promise<AuthSession | null> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) {
      return null;
    }
    return resolveSessionForUser(data.session.user);
  }

  async loginWithCredentials(email: string, password: string): Promise<AuthSession> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const normalized = email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalized,
      password,
    });

    if (error || !data.user) {
      throw new Error(translateAuthError(error?.message));
    }

    const session = await resolveSessionForUser(data.user);
    if (!session) {
      throw new Error('Não foi possível estabelecer a sessão do usuário.');
    }

    await recordAuditLog({
      action: 'USER_LOGIN',
      targetType: 'auth',
      targetId: session.activeUserId,
      details: `Autenticação realizada por ${session.email}.`,
    });

    return session;
  }

  async registerUser(input: RegisterUserInput): Promise<RegisterUserResult> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const normalizedEmail = input.email.trim().toLowerCase();

    const { data: settingsRow } = await supabase
      .from('platform_settings')
      .select('allow_self_registration')
      .eq('id', 'global')
      .maybeSingle();

    if (
      settingsRow &&
      (settingsRow as { allow_self_registration?: boolean }).allow_self_registration === false
    ) {
      throw new Error('O cadastro de novas contas está desativado pela administração.');
    }

    const safeRole: 'student' | 'teacher' = input.role === 'teacher' ? 'teacher' : 'student';

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          name: input.name.trim(),
          role: safeRole,
        },
      },
    });

    if (error || !data.user) {
      throw new Error(translateAuthError(error?.message));
    }

    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('Este endereço de e-mail já está cadastrado.');
    }

    if (!data.session) {
      return {
        session: null,
        requiresEmailConfirmation: true,
      };
    }

    const session = await resolveSessionForUser(data.user);
    await recordAuditLog({
      action: 'USER_REGISTERED',
      targetType: 'auth',
      targetId: data.user.id,
      details: `Nova conta registrada para ${normalizedEmail} (${safeRole}).`,
    });

    return {
      session,
      requiresEmailConfirmation: false,
    };
  }

  async requestPasswordRecovery(email: string): Promise<{ message: string }> {
    const supabase = getSupabaseClient();
    const normalized = email.trim().toLowerCase();
    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    return {
      message: `Enviamos as instruções de redefinição de senha para ${normalized}. Verifique sua caixa de entrada e spam.`,
    };
  }

  async resetPassword(newPassword: string): Promise<{ message: string }> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    return {
      message: 'Sua senha foi redefinida com sucesso. Você já pode acessar sua conta.',
    };
  }

  async logout(): Promise<void> {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
  }

  onSessionChange(listener: (session: AuthSession | null) => void): () => void {
    this.ensureAuthListener();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
