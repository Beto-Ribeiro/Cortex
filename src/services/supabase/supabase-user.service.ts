import { createEphemeralSupabaseClient, getSupabaseClient } from '@/lib/supabase';
import type { UserService } from '@/services/contracts/user.service';
import type {
  AuditLogEntry,
  PlatformSettings,
  User,
  UserRole,
  UserStatus,
} from '@/types/domain.types';
import type {
  CreateUserInput,
  PublicTeacherProfile,
  UpdateUserProfileInput,
  UserFilterInput,
} from '@/types/dto.types';
import { recordAuditLog } from './audit-logger';
import { SupabaseCourseService } from './supabase-course.service';

interface ProfileRow {
  id: string;
  name: string;
  email?: string | null;
  role: UserRole;
  status: UserStatus;
  title?: string | null;
  bio?: string | null;
  avatar_label: string;
  specialty?: string | null;
  created_at: string;
  updated_at: string;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Cortex LMS',
  allowSelfRegistration: true,
  requireModerationBeforePublish: false,
  openEnrollments: true,
  maintenanceBannerMessage: '',
  isMaintenanceBannerEnabled: false,
};

function mapProfileRow(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email ?? '',
    role: row.role,
    status: row.status,
    title: row.title ?? undefined,
    bio: row.bio ?? undefined,
    avatarLabel: row.avatar_label || 'CX',
    specialty: row.specialty ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseUserService implements UserService {
  async listUsers(filter?: UserFilterInput): Promise<User[]> {
    const supabase = getSupabaseClient();
    let query = supabase.from('profiles').select('*').order('name', { ascending: true });

    if (filter?.role && filter.role !== 'all') {
      query = query.eq('role', filter.role);
    }
    if (filter?.status && filter.status !== 'all') {
      query = query.eq('status', filter.status);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Erro ao listar usuários: ${error.message}`);
    }

    let users = ((data ?? []) as ProfileRow[]).map(mapProfileRow);
    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.specialty ?? '').toLowerCase().includes(q),
      );
    }
    return users;
  }

  async getUserById(userId: string): Promise<User | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao carregar usuário: ${error.message}`);
    }

    return data ? mapProfileRow(data as ProfileRow) : null;
  }

  async getPublicTeacherProfile(teacherId: string): Promise<PublicTeacherProfile | null> {
    const supabase = getSupabaseClient();
    let teacher: User | null = null;

    const { data: rpcRows, error: rpcErr } = await supabase.rpc('get_course_instructors', {
      p_user_ids: [teacherId],
    });

    if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
      teacher = mapProfileRow(rpcRows[0] as ProfileRow);
    } else {
      const { data: profileRow, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', teacherId)
        .maybeSingle();

      if (error) {
        throw new Error(`Erro ao carregar perfil docente: ${error.message}`);
      }
      if (profileRow) {
        teacher = mapProfileRow(profileRow as ProfileRow);
      }
    }

    if (!teacher) {
      return null;
    }

    const courseService = new SupabaseCourseService();
    const allPublished = await courseService.listPublicCourses();
    const publishedCourses = allPublished.filter((c) => c.teacherId === teacherId);
    const totalStudents = publishedCourses.reduce(
      (sum, course) => sum + course.enrolledStudentsCount,
      0,
    );

    return {
      teacher,
      publishedCourses,
      totalStudents,
      totalPublishedCourses: publishedCourses.length,
    };
  }

  async createUser(input: CreateUserInput): Promise<User> {
    const supabase = getSupabaseClient();
    const normalizedEmail = input.email.trim().toLowerCase();
    const cleanName = input.name.trim();
    const avatarLabel =
      cleanName
        .replace(/\s+/g, '')
        .slice(0, 2)
        .toUpperCase() || 'CX';

    // 1. Tenta via endpoint Serverless seguro da Vercel (/api/admin/users com service_role)
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;

    if (accessToken && typeof fetch === 'function') {
      const apiOrigin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : '';
      let apiError: Error | null = null;

      try {
        const response = await fetch(`${apiOrigin}/api/admin/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            name: cleanName,
            email: normalizedEmail,
            password: input.password,
            role: input.role,
            title: input.title?.trim(),
            bio: input.bio?.trim(),
            specialty: input.specialty?.trim(),
          }),
        });

        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('application/json')) {
          if (response.ok) {
            const payload = (await response.json()) as { user: ProfileRow };
            return mapProfileRow(payload.user);
          }

          if (response.status !== 404 && response.status !== 501) {
            const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
            apiError = new Error(errPayload.error || 'Não foi possível criar o usuário.');
          }
        }
      } catch {
        // Ambiente sem servidor Serverless local (ex.: vite dev): prossegue para o fallback direto
      }

      if (apiError) {
        throw apiError;
      }
    }

    // 2. Fallback seguro sem encerrar a sessao atual do administrador
    const ephemeral = createEphemeralSupabaseClient();
    const initialRole: 'student' | 'teacher' = input.role === 'teacher' ? 'teacher' : 'student';

    const { data: signUpData, error: signUpErr } = await ephemeral.auth.signUp({
      email: normalizedEmail,
      password: input.password,
      options: {
        data: {
          name: cleanName,
          role: initialRole,
          title: input.title?.trim() || null,
          bio: input.bio?.trim() || null,
          specialty: input.specialty?.trim() || null,
          avatar_label: avatarLabel,
        },
      },
    });

    if (signUpErr || !signUpData.user) {
      throw new Error(signUpErr?.message || 'Erro ao criar conta no Supabase Auth.');
    }

    if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
      throw new Error('Já existe um usuário cadastrado com este e-mail.');
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from('profiles')
      .upsert({
        id: signUpData.user.id,
        name: cleanName,
        email: normalizedEmail,
        role: input.role,
        status: 'active',
        title: input.title?.trim() || null,
        bio: input.bio?.trim() || null,
        specialty: input.specialty?.trim() || null,
        avatar_label: avatarLabel,
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (profileErr) {
      throw new Error(`Usuário criado no Auth, mas houve erro ao salvar perfil: ${profileErr.message}`);
    }

    await recordAuditLog({
      action: 'USER_CREATED',
      targetType: 'user',
      targetId: signUpData.user.id,
      details: `Conta criada para ${cleanName} (${normalizedEmail}) com perfil ${input.role}.`,
    });

    return mapProfileRow(profileRow as ProfileRow);
  }

  async updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<User> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({
        name: input.name.trim(),
        title: input.title?.trim() || null,
        bio: input.bio?.trim() || null,
        specialty: input.specialty?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao atualizar perfil: ${error.message}`);
    }

    const updated = mapProfileRow(data as ProfileRow);
    await recordAuditLog({
      action: 'PROFILE_UPDATED',
      targetType: 'user',
      targetId: userId,
      details: `Perfil atualizado para ${updated.name}.`,
    });

    return updated;
  }

  private async syncAdminAuthPatch(patch: {
    userId: string;
    role?: UserRole;
    status?: UserStatus;
  }): Promise<void> {
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || typeof fetch !== 'function') return;

      await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
    } catch {
      // Sincronizacao Auth Admin opcional caso SUPABASE_SERVICE_ROLE_KEY esteja configurada
    }
  }

  async updateUserRole(userId: string, role: UserRole): Promise<User> {
    const supabase = getSupabaseClient();
    await this.syncAdminAuthPatch({ userId, role });

    const { data, error } = await supabase
      .from('profiles')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao alterar perfil de acesso: ${error.message}`);
    }

    const updated = mapProfileRow(data as ProfileRow);
    await recordAuditLog({
      action: 'USER_ROLE_CHANGED',
      targetType: 'user',
      targetId: userId,
      details: `Perfil de ${updated.name} alterado para ${role}.`,
    });

    return updated;
  }

  async updateUserStatus(userId: string, status: UserStatus): Promise<User> {
    const supabase = getSupabaseClient();
    await this.syncAdminAuthPatch({ userId, status });

    const { data, error } = await supabase
      .from('profiles')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao alterar status do usuário: ${error.message}`);
    }

    const updated = mapProfileRow(data as ProfileRow);
    await recordAuditLog({
      action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      targetType: 'user',
      targetId: userId,
      details: `Status da conta de ${updated.name} alterado para ${status}.`,
    });

    return updated;
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(100);

    if (error) {
      throw new Error(`Erro ao carregar logs de auditoria: ${error.message}`);
    }

    return (
      (data ?? []) as Array<{
        id: string;
        timestamp: string;
        actor_id: string;
        actor_name: string;
        actor_role: AuditLogEntry['actorRole'];
        action: string;
        target_type: AuditLogEntry['targetType'];
        target_id?: string | null;
        details: string;
      }>
    ).map((row) => ({
      id: row.id,
      timestamp: row.timestamp,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id ?? undefined,
      details: row.details,
    }));
  }

  async getPlatformSettings(): Promise<PlatformSettings> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 'global')
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao carregar configurações da plataforma: ${error.message}`);
    }

    if (!data) return DEFAULT_SETTINGS;

    const row = data as {
      platform_name: string;
      allow_self_registration: boolean;
      require_moderation_before_publish: boolean;
      open_enrollments?: boolean;
      open_demo_enrollments?: boolean;
      maintenance_banner_message: string;
      is_maintenance_banner_enabled: boolean;
    };

    return {
      platformName: row.platform_name,
      allowSelfRegistration: row.allow_self_registration,
      requireModerationBeforePublish: row.require_moderation_before_publish,
      openEnrollments: row.open_enrollments ?? row.open_demo_enrollments ?? true,
      maintenanceBannerMessage: row.maintenance_banner_message ?? '',
      isMaintenanceBannerEnabled: row.is_maintenance_banner_enabled ?? false,
    };
  }

  async updatePlatformSettings(settings: PlatformSettings): Promise<PlatformSettings> {
    const supabase = getSupabaseClient();
    const fullPayload = {
      id: 'global',
      platform_name: settings.platformName.trim() || 'Cortex LMS',
      allow_self_registration: settings.allowSelfRegistration,
      require_moderation_before_publish: settings.requireModerationBeforePublish,
      open_enrollments: settings.openEnrollments,
      open_demo_enrollments: settings.openEnrollments,
      maintenance_banner_message: settings.maintenanceBannerMessage.trim(),
      is_maintenance_banner_enabled: settings.isMaintenanceBannerEnabled,
    };

    const { error } = await supabase.from('platform_settings').upsert(fullPayload);

    if (error) {
      if (error.message.includes('open_enrollments')) {
        const { open_enrollments: _ignored, ...legacyPayload } = fullPayload;
        const { error: retryErr } = await supabase.from('platform_settings').upsert(legacyPayload);
        if (retryErr) {
          throw new Error(`Erro ao salvar configurações: ${retryErr.message}`);
        }
      } else {
        throw new Error(`Erro ao salvar configurações: ${error.message}`);
      }
    }

    await recordAuditLog({
      action: 'SETTINGS_UPDATED',
      targetType: 'settings',
      targetId: 'global',
      details: `Configurações globais da plataforma "${fullPayload.platform_name}" atualizadas.`,
    });

    return {
      ...settings,
      platformName: fullPayload.platform_name,
      maintenanceBannerMessage: fullPayload.maintenance_banner_message,
    };
  }
}
