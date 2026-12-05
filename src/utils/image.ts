import type { AppLanguage } from '../i18n/types';
import { translate } from '../i18n/useI18n';
import { normalizeExternalUrl } from './url';

const MAX_DIMENSION = 1200;
const JPEG_QUALITY = 0.86;
const IMAGE_URL_TIMEOUT_MS = 10_000;

/**
 * Validates an external http(s) image URL and verifies that it loads in the browser.
 * Returns the normalized URL on success so it can be stored without inflating local JSON.
 */
export function validateAndLoadImageUrl(
  rawUrl: string,
  lang: AppLanguage = 'uk'
): Promise<string> {
  const normalized = normalizeExternalUrl(rawUrl);
  if (!normalized) {
    return Promise.reject(new Error(translate(lang, 'errors.imageUrlInvalid')));
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(translate(lang, 'errors.imageUrlLoadFailed')));
    }, IMAGE_URL_TIMEOUT_MS);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (img.naturalWidth > 0) {
        resolve(normalized);
      } else {
        reject(new Error(translate(lang, 'errors.imageUrlLoadFailed')));
      }
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(translate(lang, 'errors.imageUrlLoadFailed')));
    };

    img.src = normalized;
  });
}

/**
 * Reads an image File and returns a Data URL.
 * Large raster images are gently resized on an offscreen canvas so local
 * IndexedDB storage stays fast and responsive.
 */
export async function fileToDataUrl(
  file: File,
  lang: AppLanguage = 'uk'
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(translate(lang, 'errors.imageOnly'));
  }

  const rawDataUrl = await readAsDataUrl(file, lang);

  // Preserve SVGs and small files directly
  if (file.type === 'image/svg+xml' || file.size < 250_000) {
    return rawDataUrl;
  }

  try {
    return await compressImageDataUrl(rawDataUrl, file.type, lang);
  } catch {
    return rawDataUrl;
  }
}

function readAsDataUrl(file: File, lang: AppLanguage): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(translate(lang, 'errors.imageReadFailed')));
      }
    };
    reader.onerror = () => reject(new Error(translate(lang, 'errors.fileReadFailed')));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  mimeType: string,
  lang: AppLanguage
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
        resolve(dataUrl);
        return;
      }

      if (width > height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const targetType = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(targetType, JPEG_QUALITY));
    };
    img.onerror = () => reject(new Error(translate(lang, 'errors.imageProcessFailed')));
    img.src = dataUrl;
  });
}
