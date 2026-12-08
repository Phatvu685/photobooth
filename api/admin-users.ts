// Vercel Serverless Function: POST /api/admin-users
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY securely on server-side (NEVER exposed to browser)
import { createClient } from '@supabase/supabase-js';

interface ReqLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) {
    return res.status(500).json({
      ok: false,
      error: 'Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server environment.',
    });
  }

  // Verify caller has a valid Supabase admin session
  const authHeader =
    (typeof req.headers?.authorization === 'string' ? req.headers.authorization : '') ||
    (typeof req.headers?.Authorization === 'string' ? req.headers.Authorization : '');
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return res.status(401).json({ ok: false, error: 'Missing Authorization token' });
  }

  const supabaseAdmin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerData, error: callerErr } = await supabaseAdmin.auth.getUser(token);
  if (callerErr || !callerData?.user) {
    return res.status(401).json({ ok: false, error: 'Invalid session token' });
  }

  const { data: callerProfile } = await supabaseAdmin
    .from('profiles')
    .select('role, status')
    .eq('id', callerData.user.id)
    .maybeSingle();

  if (callerProfile?.role !== 'admin' || callerProfile?.status !== 'active') {
    return res.status(403).json({ ok: false, error: 'Admin role required' });
  }

  const body = (req.body || {}) as {
    type?: 'create' | 'update' | 'lock' | 'reset_password' | 'delete';
    id?: string;
    email?: string;
    name?: string;
    phone?: string;
    studioName?: string;
    role?: 'customer' | 'staff' | 'admin';
    status?: 'active' | 'locked';
    password?: string;
  };

  try {
    if (body.type === 'create' && body.email) {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: body.email,
        password: body.password || `Lumi@${Math.random().toString(36).slice(2, 10)}`,
        email_confirm: true,
        user_metadata: {
          full_name: body.name || body.email.split('@')[0],
          studio_name: body.studioName || 'Thành viên LumiBooth',
          phone: body.phone || '',
        },
      });
      if (error) return res.status(400).json({ ok: false, error: error.message });
      if (created.user?.id && body.role) {
        await supabaseAdmin
          .from('profiles')
          .update({
            role: body.role,
            phone: body.phone || null,
            studio_name: body.studioName || 'Thành viên LumiBooth',
          })
          .eq('id', created.user.id);
      }
      return res.status(200).json({ ok: true, id: created.user?.id });
    }

    if (body.type === 'update' && body.id) {
      await supabaseAdmin
        .from('profiles')
        .update({
          ...(body.name ? { full_name: body.name } : {}),
          ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
          ...(body.studioName ? { studio_name: body.studioName } : {}),
          ...(body.role ? { role: body.role } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.id);
      return res.status(200).json({ ok: true });
    }

    if (body.type === 'lock' && body.id && body.status) {
      await supabaseAdmin
        .from('profiles')
        .update({ status: body.status, updated_at: new Date().toISOString() })
        .eq('id', body.id);
      await supabaseAdmin.auth.admin.updateUserById(body.id, {
        ban_duration: body.status === 'locked' ? '876000h' : 'none',
      });
      return res.status(200).json({ ok: true });
    }

    if (body.type === 'reset_password' && body.id && body.password) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(body.id, {
        password: body.password,
      });
      if (error) return res.status(400).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true });
    }

    if (body.type === 'delete' && body.id) {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(body.id);
      if (error) return res.status(400).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
}
