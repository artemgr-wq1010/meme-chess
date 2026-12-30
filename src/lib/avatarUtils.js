export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const AVATAR_OUTPUT_SIZE = 128; // 128x128 px
export const MAX_AVATAR_DATA_URL_LENGTH = 60_000; // ~60 KB

const QUALITY_STEPS = [0.78, 0.68, 0.56, 0.44, 0.34, 0.25];

export function isValidAvatarUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120_000) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export function validateAvatarFile(file) {
  if (!file) {
    return { valid: false, error: 'Файл не выбран' };
  }
  const type = typeof file.type === 'string' ? file.type.toLowerCase() : '';
  if (!type.startsWith('image/')) {
    return {
      valid: false,
      error: 'Можно загрузить только изображение (PNG, JPG, WebP или GIF)',
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_AVATAR_FILE_BYTES) {
    return {
      valid: false,
      error: 'Файл слишком большой — выберите изображение до 5 МБ',
    };
  }
  return { valid: true, error: null };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    if (typeof URL === 'undefined' || typeof Image === 'undefined') {
      reject(new Error('Загрузка изображений не поддерживается в этой среде'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error('Файл повреждён или не является изображением'));
        return;
      }
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Не удалось прочитать изображение — возможно, файл повреждён'));
    };

    img.src = objectUrl;
  });
}

function encodeCanvasWithinLimit(canvas) {
  // Probe WebP support at first quality step; fall back to JPEG if browser returns image/png
  const webpProbe = canvas.toDataURL('image/webp', QUALITY_STEPS[0]);
  const mimeType = webpProbe.startsWith('data:image/webp')
    ? 'image/webp'
    : 'image/jpeg';

  let best =
    mimeType === 'image/webp'
      ? webpProbe
      : canvas.toDataURL('image/jpeg', QUALITY_STEPS[0]);

  if (best.length <= MAX_AVATAR_DATA_URL_LENGTH) {
    return best;
  }

  for (let i = 1; i < QUALITY_STEPS.length; i += 1) {
    best = canvas.toDataURL(mimeType, QUALITY_STEPS[i]);
    if (best.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return best;
    }
  }

  // Final safeguard: downscale to 96x96 if even lowest quality exceeded 60 KB
  if (best.length > MAX_AVATAR_DATA_URL_LENGTH) {
    const small = document.createElement('canvas');
    small.width = 96;
    small.height = 96;
    const sCtx = small.getContext('2d');
    if (sCtx) {
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';
      sCtx.drawImage(canvas, 0, 0, 96, 96);
      best = small.toDataURL(mimeType, 0.55);
    }
  }

  return best;
}

/**
 * Validates an uploaded image file, center-crops it to a square (cover),
 * resizes to 128x128 px, and compresses to a WebP (or JPEG fallback) data URL <= ~60 KB.
 */
export async function processAvatarFile(file) {
  const check = validateAvatarFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const img = await loadImageFromFile(file);

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_OUTPUT_SIZE;
  canvas.height = AVATAR_OUTPUT_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не удалось обработать изображение');
  }

  const srcWidth = img.naturalWidth;
  const srcHeight = img.naturalHeight;
  const cropSide = Math.min(srcWidth, srcHeight);
  const sx = Math.floor((srcWidth - cropSide) / 2);
  const sy = Math.floor((srcHeight - cropSide) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE);
  ctx.drawImage(
    img,
    sx,
    sy,
    cropSide,
    cropSide,
    0,
    0,
    AVATAR_OUTPUT_SIZE,
    AVATAR_OUTPUT_SIZE
  );

  const dataUrl = encodeCanvasWithinLimit(canvas);
  if (!isValidAvatarUrl(dataUrl)) {
    throw new Error('Не удалось сжать изображение');
  }

  return dataUrl;
}
