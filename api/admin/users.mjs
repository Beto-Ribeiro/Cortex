import { createClient } from '@supabase/supabase-js';

function resolveServerEnv() {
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

function parseBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const { supabaseUrl, publicKey, serviceKey } = resolveServerEnv();

  if (!supabaseUrl || !publicKey) {
    return res.status(500).json({
      error: 'Configuração do Supabase ausente no servidor Vercel.',
    });
  }

  if (!serviceKey) {
    return res.status(501).json({
      code: 'ADMIN_KEY_NOT_CONFIGURED',
      error:
        'SUPABASE_SERVICE_ROLE_KEY não configurada na Vercel para operações administrativas privilegiadas.',
    });
  }

  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    return res.status(401).json({ error: 'Token de autenticação ausente.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerAuth, error: callerErr } = await supabaseAdmin.auth.getUser(token);
  if (callerErr || !callerAuth?.user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }

  const { data: callerProfile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status')
    .eq('id', callerAuth.user.id)
    .maybeSingle();

  if (profileErr || !callerProfile || callerProfile.role !== 'admin' || callerProfile.status !== 'active') {
    return res.status(403).json({ error: 'Apenas administradores ativos podem gerenciar contas.' });
  }

  const body = parseBody(req.body);

  if (req.method === 'POST') {
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = ['student', 'teacher', 'admin'].includes(body.role) ? body.role : 'student';
    const title = body.title ? String(body.title).trim() : null;
    const bio = body.bio ? String(body.bio).trim() : null;
    const specialty = body.specialty ? String(body.specialty).trim() : null;

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        error: 'Informe nome, e-mail válido e senha com no mínimo 6 caracteres.',
      });
    }

    const avatarLabel =
      name
        .replace(/\s+/g, '')
        .slice(0, 2)
        .toUpperCase() || 'CX';

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role, status: 'active' },
      user_metadata: {
        name,
        role,
        title,
        bio,
        specialty,
        avatar_label: avatarLabel,
      },
    });

    if (createErr || !created?.user) {
      return res.status(400).json({
        error: createErr?.message || 'Não foi possível criar o usuário no Supabase Auth.',
      });
    }

    const { data: upsertedProfile, error: upsertErr } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: created.user.id,
        name,
        email,
        role,
        status: 'active',
        title,
        bio,
        specialty,
        avatar_label: avatarLabel,
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (upsertErr) {
      return res.status(500).json({ error: upsertErr.message });
    }

    await supabaseAdmin.from('audit_logs').insert({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      actor_id: callerProfile.id,
      actor_name: callerProfile.name,
      actor_role: 'admin',
      action: 'USER_CREATED',
      target_type: 'user',
      target_id: created.user.id,
      details: `Conta criada para ${name} (${email}) com perfil ${role}.`,
    });

    return res.status(201).json({ user: upsertedProfile });
  }

  if (req.method === 'PATCH') {
    const userId = String(body.userId || '').trim();
    if (!userId) {
      return res.status(400).json({ error: 'userId é obrigatório.' });
    }

    const profilePatch = { updated_at: new Date().toISOString() };
    const authPatch = {};

    if (body.role && ['student', 'teacher', 'admin'].includes(body.role)) {
      profilePatch.role = body.role;
      authPatch.app_metadata = { ...(authPatch.app_metadata || {}), role: body.role };
    }

    if (body.status && ['active', 'suspended'].includes(body.status)) {
      profilePatch.status = body.status;
      authPatch.app_metadata = { ...(authPatch.app_metadata || {}), status: body.status };
      authPatch.ban_duration = body.status === 'suspended' ? '876000h' : 'none';
    }

    if (Object.keys(authPatch).length > 0) {
      await supabaseAdmin.auth.admin.updateUserById(userId, authPatch);
    }

    const { data: updatedProfile, error: updateErr } = await supabaseAdmin
      .from('profiles')
      .update(profilePatch)
      .eq('id', userId)
      .select('*')
      .single();

    if (updateErr) {
      return res.status(500).json({ error: updateErr.message });
    }

    return res.status(200).json({ user: updatedProfile });
  }
}
