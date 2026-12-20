import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

export const STORAGE_BUCKET =
  (process.env.SUPABASE_STORAGE_BUCKET || 'item-images').trim() || 'item-images';

const RESERVED_SLUGS = new Set([
  'admin',
  'super-admin',
  'superadmin',
  'api',
  'login',
  'logout',
  's',
  'store',
  'stores',
  'health',
]);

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

export function normalizeSlug(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function validateSlug(slug) {
  if (!slug || slug.length < 2 || slug.length > 60) {
    return 'Store link slug must be between 2 and 60 characters (letters, numbers, hyphens).';
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return 'Store link slug can only contain lowercase letters, numbers, and hyphens.';
  }
  if (RESERVED_SLUGS.has(slug)) {
    return `"${slug}" is a reserved URL slug. Please choose another.`;
  }
  return null;
}

export function normalizeExchangeRates(raw, baseCurrency = '$') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const baseUpper = String(baseCurrency || '$').trim().toUpperCase();
  const clean = {};
  for (const [key, val] of Object.entries(raw)) {
    const code = String(key || '').trim().slice(0, 16);
    if (!code || code.toUpperCase() === baseUpper) continue;
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      clean[code] = Math.round(num * 1000000) / 1000000;
    }
  }
  return clean;
}

export function serializeStore(row) {
  const currencySymbol = row.currency_symbol || '$';
  return {
    id: row.id,
    slug: row.slug,
    storeName: row.store_name || 'Our Catalog',
    storeNameAr: row.store_name_ar || 'كتالوج المنتجات',
    storeSubtitle: row.store_subtitle || '',
    storeSubtitleAr: row.store_subtitle_ar || '',
    currencySymbol,
    currencyPosition: row.currency_position === 'after' ? 'after' : 'before',
    exchangeRates: normalizeExchangeRates(row.exchange_rates, currencySymbol),
    whatsappNumber: row.whatsapp_number || '',
    phoneNumber: row.phone_number || '',
    defaultLanguage: row.default_language === 'ar' ? 'ar' : 'en',
    enableOrders: row.enable_orders !== false,
    boxUnitLabel: row.box_unit_label || 'Box',
    boxUnitLabelAr: row.box_unit_label_ar || 'صندوق',
    itemUnitLabel: row.item_unit_label || 'Pcs',
    itemUnitLabelAr: row.item_unit_label_ar || 'حبة',
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function rememberStoreCategory(storeId, category) {
  const clean = typeof category === 'string' ? category.trim().slice(0, 80) : '';
  if (!storeId || !clean) return;

  const supabase = getSupabase();
  const { data } = await supabase
    .from('stores')
    .select('saved_categories')
    .eq('id', storeId)
    .maybeSingle();

  const existing = Array.isArray(data?.saved_categories) ? data.saved_categories : [];
  const exists = existing.some(
    (c) => typeof c === 'string' && c.trim().toLowerCase() === clean.toLowerCase()
  );
  if (exists) return;

  const next = [...existing, clean].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );

  await supabase
    .from('stores')
    .update({ saved_categories: next, updated_at: new Date().toISOString() })
    .eq('id', storeId);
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

  // Verify multi-store schema is present
  const { error: schemaCheckError } = await supabase
    .from('stores')
    .select('id', { count: 'exact', head: true });

  if (schemaCheckError) {
    if (schemaCheckError.code === '42P01' || schemaCheckError.code === 'PGRST205') {
      throw new Error(
        'Multi-store tables not found in Supabase. Please run supabase/schema.sql in your Supabase SQL Editor first.'
      );
    }
    throw new Error(`Supabase initialization failed: ${schemaCheckError.message}`);
  }

  // Ensure at least one Super Admin account exists
  const { count, error: countError } = await supabase
    .from('admins')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'super_admin');

  if (countError) {
    throw new Error(`Failed to check super admin accounts: ${countError.message}`);
  }

  if (count === 0) {
    const defaultUsername = (
      process.env.SUPER_ADMIN_USERNAME ||
      process.env.ADMIN_USERNAME ||
      'superadmin'
    ).trim();
    const defaultPassword =
      process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'admin123';
    const isDefault = defaultPassword === 'admin123';

    const { error: insertError } = await supabase.from('admins').insert({
      username: defaultUsername,
      password_hash: hashPassword(defaultPassword),
      role: 'super_admin',
      store_id: null,
      must_change_password: isDefault,
    });

    // Ignore unique violation if two serverless instances raced on first boot
    if (insertError && insertError.code !== '23505') {
      throw new Error(`Failed to seed default super admin: ${insertError.message}`);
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
