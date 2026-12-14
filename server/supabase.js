import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

export const STORAGE_BUCKET =
  (process.env.SUPABASE_STORAGE_BUCKET || 'item-images').trim() || 'item-images';

let cachedClient = null;
let initPromise = null;

export function getSupabase() {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    const err = new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment variables.'
    );
    err.statusCode = 500;
    throw err;
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}

export function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash).split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

async function runInitialization() {
  const supabase = getSupabase();

  // Ensure default store_settings row exists
  const { error: settingsError } = await supabase
    .from('store_settings')
    .upsert({ id: 1 }, { onConflict: 'id', ignoreDuplicates: true });

  if (settingsError) {
    if (settingsError.code === '42P01' || settingsError.code === 'PGRST205') {
      throw new Error(
        'Database tables not found in Supabase. Please run supabase/schema.sql in your Supabase SQL Editor first.'
      );
    }
    throw new Error(`Supabase initialization failed: ${settingsError.message}`);
  }

  // Seed initial admin if none exists yet
  const { count, error: countError } = await supabase
    .from('admins')
    .select('id', { count: 'exact', head: true });

  if (countError) {
    throw new Error(`Failed to check admin accounts: ${countError.message}`);
  }

  if (count === 0) {
    const defaultUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
    const defaultPassword = process.env.ADMIN_PASSWORD || 'admin123';
    const isDefault = defaultUsername === 'admin' && defaultPassword === 'admin123';

    const { error: insertError } = await supabase.from('admins').insert({
      username: defaultUsername,
      password_hash: hashPassword(defaultPassword),
      must_change_password: isDefault,
    });

    // Ignore unique violation if two serverless instances raced on first boot
    if (insertError && insertError.code !== '23505') {
      throw new Error(`Failed to seed default admin: ${insertError.message}`);
    }
  }
}

export function ensureInitialized() {
  if (!initPromise) {
    initPromise = runInitialization().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
