import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = import.meta.env as Record<string, string | undefined>;

const resolvedUrl = (
  env.VITE_SUPABASE_URL ||
  env.NEXT_PUBLIC_SUPABASE_URL ||
  (typeof __CORTEX_SUPABASE_URL__ !== 'undefined' ? __CORTEX_SUPABASE_URL__ : '') ||
  ''
).trim();

const resolvedPublicKey = (
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_ANON_KEY ||
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  (typeof __CORTEX_SUPABASE_PUBLIC_KEY__ !== 'undefined' ? __CORTEX_SUPABASE_PUBLIC_KEY__ : '') ||
  ''
).trim();

let client: SupabaseClient | null = null;

export const isSupabaseConfigured = Boolean(resolvedUrl && resolvedPublicKey);

export function getSupabaseConfig(): { url: string; publicKey: string } {
  return {
    url: resolvedUrl,
    publicKey: resolvedPublicKey,
  };
}

export function setSupabaseClient(customClient: SupabaseClient | null): void {
  client = customClient;
}

export function getSupabaseClient(): SupabaseClient {
  if (client) {
    return client;
  }

  if (!resolvedUrl || !resolvedPublicKey) {
    throw new Error(
      'Configuração do Supabase ausente. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (ou VITE_SUPABASE_PUBLISHABLE_KEY) nas variáveis de ambiente da Vercel.',
    );
  }

  client = createClient(resolvedUrl, resolvedPublicKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return client;
}

export function createEphemeralSupabaseClient(): SupabaseClient {
  if (!resolvedUrl || !resolvedPublicKey) {
    return getSupabaseClient();
  }

  return createClient(resolvedUrl, resolvedPublicKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'cortex-ephemeral-admin-provisioning',
    },
  });
}
