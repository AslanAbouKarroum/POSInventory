const MAX_DIMENSION = 1280;
const SKIP_BELOW_BYTES = 160 * 1024; // Skip already-small files (< 160 KB)
const QUALITY = 0.82;

/**
 * Resizes and compresses large product photos client-side before upload so
 * uploads stay fast on mobile networks and storage usage remains minimal.
 */
export async function compressImageFile(file: File): Promise<File> {
  // Preserve animated GIFs and skip tiny files or non-images
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/gif' ||
    file.size <= SKIP_BELOW_BYTES
  ) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to decode image'));
      image.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP for best size/quality ratio; fall back to JPEG if unsupported
    const tryEncode = (mimeType: string) =>
      new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), mimeType, QUALITY)
      );

    let blob = await tryEncode('image/webp');
    let outMime = 'image/webp';
    let outExt = '.webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await tryEncode('image/jpeg');
      outMime = 'image/jpeg';
      outExt = '.jpg';
    }

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'product';
    return new File([blob], `${baseName}${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
