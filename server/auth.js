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
    .select('token_hash, expires_at, admins!inner(id, username, must_change_password)')
    .eq('token_hash', tokenHash)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data) return null;

  const adminRow = Array.isArray(data.admins) ? data.admins[0] : data.admins;
  if (!adminRow) return null;

  return {
    id: adminRow.id,
    username: adminRow.username,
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

export async function requireAdmin(req, res, next) {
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
