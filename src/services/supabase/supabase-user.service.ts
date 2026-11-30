import { getSupabaseClient } from '@/lib/supabase';
import type { UserService } from '@/services/contracts/user.service';
import { MockUserService } from '@/services/mock/mock-user.service';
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
import { isSchemaMissingError, markSchemaMissingNotice } from './supabase-fallback';

interface ProfileRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  title?: string | null;
  bio?: string | null;
  avatar_label: string;
  specialty?: string | null;
  created_at: string;
  updated_at: string;
}

function mapProfileRow(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    title: row.title ?? undefined,
    bio: row.bio ?? undefined,
    avatarLabel: row.avatar_label,
    specialty: row.specialty ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseUserService implements UserService {
  private fallback = new MockUserService();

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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listUsers(filter);
      }
      throw new Error(error.message);
    }

    let users = (data as ProfileRow[]).map(mapProfileRow);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        // Resolve pelo usuario autenticado no Supabase Auth caso profiles ainda nao exista
        const { data: authData } = await supabase.auth.getUser();
        if (authData.user && authData.user.id === userId) {
          const meta = (authData.user.user_metadata ?? {}) as Record<string, string | undefined>;
          const role = (meta.role as UserRole) ?? 'student';
          return {
            id: authData.user.id,
            name: meta.name ?? authData.user.email ?? 'Usuário Cortex',
            email: authData.user.email ?? '',
            role,
            status: 'active',
            title: meta.title,
            bio: meta.bio,
            avatarLabel: meta.avatar_label ?? 'CX',
            specialty: meta.specialty,
            createdAt: authData.user.created_at ?? new Date().toISOString(),
            updatedAt: authData.user.updated_at ?? new Date().toISOString(),
          };
        }
        return this.fallback.getUserById(userId);
      }
      throw new Error(error.message);
    }

    return data ? mapProfileRow(data as ProfileRow) : null;
  }

  async getPublicTeacherProfile(teacherId: string): Promise<PublicTeacherProfile | null> {
    const supabase = getSupabaseClient();
    const { data: teacherRow, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', teacherId)
      .eq('role', 'teacher')
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getPublicTeacherProfile(teacherId);
      }
      throw new Error(error.message);
    }
    if (!teacherRow) return null;

    return this.fallback.getPublicTeacherProfile(teacherId);
  }

  async createUser(input: CreateUserInput): Promise<User> {
    return this.fallback.createUser(input);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateUserProfile(userId, input);
      }
      throw new Error(error.message);
    }

    return mapProfileRow(data as ProfileRow);
  }

  async updateUserRole(userId: string, role: UserRole): Promise<User> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateUserRole(userId, role);
      }
      throw new Error(error.message);
    }

    return mapProfileRow(data as ProfileRow);
  }

  async updateUserStatus(userId: string, status: UserStatus): Promise<User> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateUserStatus(userId, status);
      }
      throw new Error(error.message);
    }

    return mapProfileRow(data as ProfileRow);
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(100);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listAuditLogs();
      }
      throw new Error(error.message);
    }

    return (
      data as Array<{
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getPlatformSettings();
      }
      throw new Error(error.message);
    }

    if (!data) return this.fallback.getPlatformSettings();
    const row = data as {
      platform_name: string;
      allow_self_registration: boolean;
      require_moderation_before_publish: boolean;
      open_demo_enrollments: boolean;
      maintenance_banner_message: string;
      is_maintenance_banner_enabled: boolean;
    };

    return {
      platformName: row.platform_name,
      allowSelfRegistration: row.allow_self_registration,
      requireModerationBeforePublish: row.require_moderation_before_publish,
      openDemoEnrollments: row.open_demo_enrollments,
      maintenanceBannerMessage: row.maintenance_banner_message,
      isMaintenanceBannerEnabled: row.is_maintenance_banner_enabled,
    };
  }

  async updatePlatformSettings(settings: PlatformSettings): Promise<PlatformSettings> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('platform_settings').upsert({
      id: 'global',
      platform_name: settings.platformName,
      allow_self_registration: settings.allowSelfRegistration,
      require_moderation_before_publish: settings.requireModerationBeforePublish,
      open_demo_enrollments: settings.openDemoEnrollments,
      maintenance_banner_message: settings.maintenanceBannerMessage,
      is_maintenance_banner_enabled: settings.isMaintenanceBannerEnabled,
    });

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updatePlatformSettings(settings);
      }
      throw new Error(error.message);
    }
    return settings;
  }
}
