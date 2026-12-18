import crypto from 'node:crypto';
import { getSupabase } from './supabase.js';

export const SESSION_COOKIE_NAME = 'pos_catalog_session';
const SESSION_TTL_DAYS = 7;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function purgeExpiredSessions() {
  const supabase = getSupabase();
  await supabase.from('sessions').delete().lte('expires_at', new Date().toISOString());
}

export async function createSession(adminId) {
  const supabase = getSupabase();
  await purgeExpiredSessions();

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const maxAgeMs = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + maxAgeMs).toISOString();

  const { error } = await supabase.from('sessions').insert({
    token_hash: tokenHash,
    admin_id: adminId,
    expires_at: expiresAt,
  });

  if (error) {
    throw new Error(`Failed to create session: ${error.message}`);
  }

  return { rawToken, tokenHash, maxAgeMs };
}

export async function getSessionAdmin(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const supabase = getSupabase();
  const tokenHash = hashToken(rawToken);

  const { data, error } = await supabase
    .from('sessions')
    .select(
      'token_hash, expires_at, admins!inner(id, username, role, store_id, must_change_password, stores(id, slug, store_name, store_name_ar, is_active))'
    )
    .eq('token_hash', tokenHash)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data) return null;

  const adminRow = Array.isArray(data.admins) ? data.admins[0] : data.admins;
  if (!adminRow) return null;

  const storeRow = Array.isArray(adminRow.stores) ? adminRow.stores[0] : adminRow.stores;

  // Block store owners whose store has been suspended or deleted
  if (adminRow.role === 'store_owner') {
    if (!storeRow || storeRow.is_active === false) {
      return null;
    }
  }

  return {
    id: adminRow.id,
    username: adminRow.username,
    role: adminRow.role === 'super_admin' ? 'super_admin' : 'store_owner',
    storeId: adminRow.store_id ?? null,
    storeSlug: storeRow?.slug ?? null,
    storeName: storeRow?.store_name ?? null,
    mustChangePassword: Boolean(adminRow.must_change_password),
    tokenHash: data.token_hash,
  };
}

export async function deleteSession(rawToken) {
  if (!rawToken) return;
  const supabase = getSupabase();
  await supabase.from('sessions').delete().eq('token_hash', hashToken(rawToken));
}

export async function deleteOtherSessions(adminId, keepTokenHash) {
  const supabase = getSupabase();
  await supabase
    .from('sessions')
    .delete()
    .eq('admin_id', adminId)
    .neq('token_hash', keepTokenHash);
}

export async function deleteAllSessionsForAdmin(adminId) {
  const supabase = getSupabase();
  await supabase.from('sessions').delete().eq('admin_id', adminId);
}

export function setSessionCookie(req, res, rawToken, maxAgeMs) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.COOKIE_SECURE === 'true' ||
    Boolean(process.env.VERCEL);

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const admin = await getSessionAdmin(token);
    if (!admin) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireStoreOwner(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const admin = await getSessionAdmin(token);
    if (!admin) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (admin.role !== 'store_owner' || !admin.storeId) {
      return res.status(403).json({ error: 'Store owner account required' });
    }
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireSuperAdmin(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const admin = await getSessionAdmin(token);
    if (!admin) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (admin.role !== 'super_admin') {
      return res.status(403).json({ error: 'Super Admin access required' });
    }
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}
