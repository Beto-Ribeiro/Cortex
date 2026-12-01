import { createClient } from '@supabase/supabase-js';

function resolvePublicEnv() {
  const supabaseUrl =
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    '';

  const publicKey =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';

  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

  return { supabaseUrl, publicKey, serviceKey };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { supabaseUrl, publicKey, serviceKey } = resolvePublicEnv();

  if (!supabaseUrl || !publicKey) {
    return res.status(503).json({
      ok: false,
      supabaseConfigured: false,
      adminApiConfigured: Boolean(serviceKey),
      message:
        'Variáveis públicas do Supabase ausentes (defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY ou VITE_SUPABASE_PUBLISHABLE_KEY na Vercel).',
    });
  }

  try {
    const supabase = createClient(supabaseUrl, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await supabase.from('categories').select('id').limit(1);

    if (error) {
      return res.status(503).json({
        ok: false,
        supabaseConfigured: true,
        schemaReady: false,
        adminApiConfigured: Boolean(serviceKey),
        message: `Conectado ao Supabase, mas o schema retornou erro: ${error.message}`,
      });
    }

    return res.status(200).json({
      ok: true,
      supabaseConfigured: true,
      schemaReady: true,
      adminApiConfigured: Boolean(serviceKey),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      supabaseConfigured: true,
      adminApiConfigured: Boolean(serviceKey),
      message: err instanceof Error ? err.message : 'Erro inesperado ao verificar Supabase.',
    });
  }
}
