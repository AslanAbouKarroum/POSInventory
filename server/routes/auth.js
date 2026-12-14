import { Router } from 'express';
import {
  asyncHandler,
  escapeLikePattern,
  getSupabase,
  hashPassword,
  verifyPassword,
} from '../supabase.js';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSession,
  deleteOtherSessions,
  deleteSession,
  getSessionAdmin,
  requireAdmin,
  setSessionCookie,
} from '../auth.js';

const router = Router();

// Simple in-memory rate limit for login attempts (15 attempts per 15 minutes per IP)
const loginAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 15;

function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function clearLoginRateLimit(ip) {
  loginAttempts.delete(ip);
}

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const admin = await getSessionAdmin(token);
    if (!admin) {
      return res.json({ authenticated: false, admin: null });
    }
    res.json({
      authenticated: true,
      admin: {
        id: admin.id,
        username: admin.username,
        mustChangePassword: admin.mustChangePassword,
      },
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      return res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes and try again.',
      });
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      return res.status(400).json({ error: 'Account name and password are required.' });
    }

    const supabase = getSupabase();
    const { data: candidates, error } = await supabase
      .from('admins')
      .select('id, username, password_hash, must_change_password')
      .ilike('username', escapeLikePattern(username));

    if (error) {
      throw new Error(`Login lookup failed: ${error.message}`);
    }

    const admin = (candidates || []).find(
      (row) => row.username.toLowerCase() === username.toLowerCase()
    );

    if (!admin || !verifyPassword(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid account name or password.' });
    }

    clearLoginRateLimit(ip);
    const { rawToken, maxAgeMs } = await createSession(admin.id);
    setSessionCookie(req, res, rawToken, maxAgeMs);

    res.json({
      authenticated: true,
      admin: {
        id: admin.id,
        username: admin.username,
        mustChangePassword: Boolean(admin.must_change_password),
      },
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    await deleteSession(token);
    clearSessionCookie(res);
    res.json({ ok: true });
  })
);

router.put(
  '/credentials',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newUsername =
      typeof req.body?.newUsername === 'string' ? req.body.newUsername.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required.' });
    }

    const supabase = getSupabase();
    const { data: admin, error: fetchError } = await supabase
      .from('admins')
      .select('id, username, password_hash')
      .eq('id', req.admin.id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Failed to fetch admin account: ${fetchError.message}`);
    }

    if (!admin || !verifyPassword(currentPassword, admin.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const targetUsername = newUsername || admin.username;
    if (targetUsername.length < 3 || targetUsername.length > 50) {
      return res
        .status(400)
        .json({ error: 'Account name must be between 3 and 50 characters.' });
    }

    if (newPassword && newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const { data: conflicting, error: conflictError } = await supabase
      .from('admins')
      .select('id, username')
      .ilike('username', escapeLikePattern(targetUsername))
      .neq('id', admin.id);

    if (conflictError) {
      throw new Error(`Failed to check account name: ${conflictError.message}`);
    }

    const hasConflict = (conflicting || []).some(
      (row) => row.username.toLowerCase() === targetUsername.toLowerCase()
    );
    if (hasConflict) {
      return res.status(409).json({ error: 'That account name is already in use.' });
    }

    const nextPasswordHash = newPassword ? hashPassword(newPassword) : admin.password_hash;

    const { error: updateError } = await supabase
      .from('admins')
      .update({
        username: targetUsername,
        password_hash: nextPasswordHash,
        must_change_password: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', admin.id);

    if (updateError) {
      throw new Error(`Failed to update credentials: ${updateError.message}`);
    }

    if (newPassword) {
      await deleteOtherSessions(admin.id, req.admin.tokenHash);
    }

    res.json({
      ok: true,
      admin: {
        id: admin.id,
        username: targetUsername,
        mustChangePassword: false,
      },
    });
  })
);

export default router;
