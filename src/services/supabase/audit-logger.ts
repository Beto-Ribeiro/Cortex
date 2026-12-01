import { getSupabaseClient } from '@/lib/supabase';
import type { AuditLogEntry, UserRole } from '@/types/domain.types';

export interface AuditLogInput {
  action: string;
  targetType: AuditLogEntry['targetType'];
  targetId?: string;
  details: string;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('name, role')
      .eq('id', authUser.id)
      .maybeSingle();

    const actorName =
      (profile as { name?: string } | null)?.name ||
      (authUser.user_metadata?.name as string | undefined) ||
      authUser.email ||
      'Usuário';

    const actorRole =
      ((profile as { role?: UserRole } | null)?.role as UserRole | undefined) || 'student';

    await supabase.from('audit_logs').insert({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      actor_id: authUser.id,
      actor_name: actorName,
      actor_role: actorRole,
      action: input.action,
      target_type: input.targetType,
      target_id: input.targetId ?? null,
      details: input.details,
    });
  } catch {
    // Falhas em auditoria complementar nao devem interromper a operacao principal
  }
}
