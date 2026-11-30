import { getSupabaseClient } from '@/lib/supabase';
import type { AuthService } from '@/services/contracts/auth.service';
import { mockStorage } from '@/services/mock/mock-storage.adapter';
import type { SimulatedSession, UserRole } from '@/types/domain.types';
import type { RegisterUserInput } from '@/types/dto.types';

const DEMO_PASSWORD = 'CortexDemo@2026';

const DEMO_EMAIL_BY_ROLE: Record<UserRole, string> = {
  student: 'aluno@demo.local',
  teacher: 'professor@demo.local',
  admin: 'admin@demo.local',
};

const DEMO_USER_ID_BY_EMAIL: Record<string, string> = {
  'admin@demo.local': 'user-admin-1',
  'professor@demo.local': 'user-teacher-1',
  'marina.docente@demo.local': 'user-teacher-2',
  'carlos.docente@demo.local': 'user-teacher-3',
  'aluno@demo.local': 'user-student-1',
  'beatriz.aluna@demo.local': 'user-student-2',
  'gabriel.aluno@demo.local': 'user-student-3',
  'camila.aluna@demo.local': 'user-student-4',
  'diego.aluno@demo.local': 'user-student-5',
};

function mapSupabaseUserToSession(
  sbUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null,
): SimulatedSession | null {
  if (!sbUser) return null;
  const metaRole = sbUser.user_metadata?.role as UserRole | undefined;
  const role: UserRole =
    metaRole === 'admin' || metaRole === 'teacher' || metaRole === 'student'
      ? metaRole
      : 'student';

  return {
    isDemoSession: true,
    activeUserId: sbUser.id,
    role,
    startedAt: new Date().toISOString(),
    isExpired: mockStorage.getState().session?.isExpired ?? false,
  };
}

export class SupabaseAuthService implements AuthService {
  private listeners = new Set<(session: SimulatedSession | null) => void>();
  private subscribed = false;

  private ensureAuthListener(): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const supabase = getSupabaseClient();
    supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUserToSession(session?.user ?? null);
      for (const listener of this.listeners) {
        listener(mapped);
      }
    });
  }

  async getCurrentSession(): Promise<SimulatedSession | null> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    return mapSupabaseUserToSession(data.session?.user ?? null);
  }

  async loginWithCredentials(email: string, password: string): Promise<SimulatedSession> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const normalized = email.trim().toLowerCase();

    // Em modo de demonstracao, contas @demo.local aceitam a senha padrao provisionada
    const effectivePassword =
      normalized.endsWith('@demo.local') && password === 'demo1234' ? DEMO_PASSWORD : password;

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalized,
      password: effectivePassword,
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Credenciais inválidas no Supabase Auth.');
    }

    const mapped = mapSupabaseUserToSession(data.user)!;
    mockStorage.setSession(mapped);
    return mapped;
  }

  async loginAsDemoRole(role: UserRole, userId?: string): Promise<SimulatedSession> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();

    let targetEmail = DEMO_EMAIL_BY_ROLE[role];
    if (userId) {
      const matchedEntry = Object.entries(DEMO_USER_ID_BY_EMAIL).find(([, id]) => id === userId);
      if (matchedEntry) {
        targetEmail = matchedEntry[0];
      } else {
        const localUser = mockStorage.getState().users.find((u) => u.id === userId);
        if (localUser) targetEmail = localUser.email;
      }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: targetEmail,
      password: DEMO_PASSWORD,
    });

    if (error || !data.user) {
      throw new Error(error?.message || `Falha ao autenticar ${targetEmail} no Supabase Auth.`);
    }

    const mapped = mapSupabaseUserToSession(data.user)!;
    mockStorage.setSession(mapped);
    return mapped;
  }

  async registerSimulatedUser(input: RegisterUserInput): Promise<SimulatedSession> {
    this.ensureAuthListener();
    const supabase = getSupabaseClient();
    const normalizedEmail = input.email.trim().toLowerCase();

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: DEMO_PASSWORD,
      options: {
        data: {
          name: input.name.trim(),
          role: input.role,
        },
      },
    });

    if (error || !data.user) {
      throw new Error(error?.message || 'Erro ao criar conta no Supabase Auth.');
    }

    const mapped = mapSupabaseUserToSession(data.user)!;
    mockStorage.setSession(mapped);
    return mapped;
  }

  async requestPasswordRecovery(email: string): Promise<{ message: string }> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    if (error) {
      throw new Error(error.message);
    }
    return {
      message: `Solicitação de redefinição enviada via Supabase Auth para ${email}.`,
    };
  }

  async resetPasswordSimulated(_token: string, newPassword: string): Promise<{ message: string }> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
    return {
      message: 'Senha atualizada no Supabase Auth com sucesso.',
    };
  }

  async simulateSessionExpiry(): Promise<void> {
    const current = await this.getCurrentSession();
    if (!current) return;
    mockStorage.setSession({ ...current, isExpired: true });
  }

  async clearSimulatedExpiry(): Promise<SimulatedSession | null> {
    const current = await this.getCurrentSession();
    if (!current) return null;
    const restored: SimulatedSession = { ...current, isExpired: false };
    mockStorage.setSession(restored);
    return restored;
  }

  async logout(): Promise<void> {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    mockStorage.setSession(null);
  }

  onSessionChange(listener: (session: SimulatedSession | null) => void): () => void {
    this.ensureAuthListener();
    this.listeners.add(listener);
    const unsubMock = mockStorage.onSessionChange(listener);
    return () => {
      this.listeners.delete(listener);
      unsubMock();
    };
  }
}
