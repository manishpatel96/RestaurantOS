import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { AppError } from './errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

const MAX_SIZE_BY_KIND = {
  logo: 1024 * 1024, // 1 MB
  favicon: 512 * 1024, // 512 KB
  cover: 2 * 1024 * 1024, // 2 MB
};

/**
 * Persist an uploaded base64 data-URL image to local managed disk storage
 * under backend/uploads/branding/<scopeId>/... and return a relative URL path.
 */
export async function saveBrandingAssetFromDataUrl({ scopeId, kind = 'logo', dataUrl }) {
  if (!['logo', 'favicon', 'cover'].includes(kind)) {
    throw new AppError('Invalid branding asset kind. Expected logo, favicon, or cover.', 400, 'INVALID_ASSET_KIND');
  }

  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new AppError('Invalid image payload. Expected base64 data URL.', 400, 'INVALID_IMAGE_DATA');
  }

  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new AppError('Malformed base64 image data URL.', 400, 'INVALID_IMAGE_DATA');
  }

  const mime = match[1].toLowerCase().trim();
  const ext = ALLOWED_MIME_EXT[mime];
  if (!ext) {
    throw new AppError('Unsupported image format. Allowed: PNG, JPG, SVG, WebP, ICO.', 400, 'UNSUPPORTED_IMAGE_FORMAT');
  }

  if (kind !== 'favicon' && ext === 'ico') {
    throw new AppError('ICO format is only supported for favicons.', 400, 'UNSUPPORTED_IMAGE_FORMAT');
  }

  const buffer = Buffer.from(match[2], 'base64');
  const maxBytes = MAX_SIZE_BY_KIND[kind] || 1024 * 1024;
  if (!buffer.length || buffer.length > maxBytes) {
    const maxKb = Math.round(maxBytes / 1024);
    throw new AppError(`File exceeds maximum size of ${maxKb} KB for ${kind}.`, 400, 'FILE_TOO_LARGE');
  }

  if (ext === 'svg') {
    const svgText = buffer.toString('utf8');
    if (/<script[\s>]/i.test(svgText) || /\bon\w+=/i.test(svgText) || /javascript:/i.test(svgText)) {
      throw new AppError('Unsafe SVG content rejected.', 400, 'UNSAFE_SVG');
    }
  }

  const safeScope = String(scopeId || 'shared').replace(/[^a-zA-Z0-9_-]/g, '');
  const targetDir = path.join(UPLOADS_ROOT, 'branding', safeScope);
  await fs.mkdir(targetDir, { recursive: true });

  const fileName = `${kind}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await fs.writeFile(fullPath, buffer);

  return {
    url: `/uploads/branding/${safeScope}/${fileName}`,
    mime,
    sizeBytes: buffer.length,
    ext,
  };
}
