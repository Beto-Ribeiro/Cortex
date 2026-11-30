import type { PostgrestError } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import { mockStorage } from '@/services/mock/mock-storage.adapter';

let schemaMissingNotified = false;

export function isSchemaMissingError(
  error: PostgrestError | { message?: string; code?: string } | null,
): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42P17' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist') ||
    msg.includes('infinite recursion')
  );
}

export function markSchemaMissingNotice(error?: { message?: string } | null): void {
  if (!schemaMissingNotified) {
    schemaMissingNotified = true;
    console.info(
      '[Cortex Supabase] Tabelas SQL ainda não aplicadas no banco. Aplicando fallback local até executar supabase/migrations/20261130000001_cortex_schema_rls_and_seed.sql.',
      error?.message ?? '',
    );
  }
}

export function isSchemaPendingNoticeActive(): boolean {
  return schemaMissingNotified;
}

export async function resolveFallbackUserId(userId: string): Promise<string> {
  const users = mockStorage.getState().users;
  if (users.some((u) => u.id === userId)) return userId;
  try {
    const { data } = await getSupabaseClient().auth.getUser();
    const email = data.user?.email?.toLowerCase();
    if (email) {
      const matched = users.find((u) => u.email.toLowerCase() === email);
      if (matched) return matched.id;
    }
  } catch {
    // ignore
  }
  return userId;
}
