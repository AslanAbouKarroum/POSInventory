import multer from 'multer';
import crypto from 'node:crypto';
import { getSupabase, STORAGE_BUCKET } from './supabase.js';

const ALLOWED_MIME_TO_EXT = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['image/avif', '.avif'],
]);

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 4 * 1024 * 1024, // 4 MB max (also safely under Vercel's 4.5 MB body limit)
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TO_EXT.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WebP, GIF, or AVIF images are allowed'));
    }
  },
});

export async function uploadToSupabaseStorage(file, storeId) {
  if (!file) return null;

  const supabase = getSupabase();
  const ext = ALLOWED_MIME_TO_EXT.get(file.mimetype) || '.jpg';
  const folder = storeId ? `stores/${storeId}` : 'items';
  const objectPath = `${folder}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new Error(`Image upload to Supabase Storage failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);

  return {
    imageUrl: data.publicUrl,
    imagePath: objectPath,
  };
}

export async function removeFromSupabaseStorage(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return;
  try {
    const supabase = getSupabase();
    await supabase.storage.from(STORAGE_BUCKET).remove([imagePath]);
  } catch {
    // Ignore storage cleanup errors so DB operations stay reliable
  }
}

export async function removeManyFromSupabaseStorage(imagePaths) {
  const validPaths = (imagePaths || []).filter(
    (p) => typeof p === 'string' && p.trim().length > 0
  );
  if (validPaths.length === 0) return;

  try {
    const supabase = getSupabase();
    // Remove in batches of 100
    for (let i = 0; i < validPaths.length; i += 100) {
      await supabase.storage.from(STORAGE_BUCKET).remove(validPaths.slice(i, i + 100));
    }
  } catch {
    // Ignore cleanup errors
  }
}
