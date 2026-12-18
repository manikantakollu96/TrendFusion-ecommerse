const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { getEnv } = require('../../config/env');
const { ApiError } = require('../../utils/api-error');

const MAX_IMAGE_URL_LENGTH = 4096;
const IMAGE_CONTENT_TYPE = /^image\/(?:avif|bmp|gif|jpeg|png|svg\+xml|webp)$/i;

function getCloudinaryImageUrl(value) {
  const { cloudName } = getEnv().cloudinary;
  if (!cloudName) throw new ApiError(503, 'Image delivery is not configured.', [], 'CLOUDINARY_NOT_CONFIGURED');
  if (typeof value !== 'string' || value.length > MAX_IMAGE_URL_LENGTH) {
    throw new ApiError(400, 'Image URL is invalid.', [], 'INVALID_IMAGE_URL');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, 'Image URL is invalid.', [], 'INVALID_IMAGE_URL');
  }

  const allowedPrefix = `/${cloudName}/image/upload/`;
  if (
    url.protocol !== 'https:'
    || url.hostname !== 'res.cloudinary.com'
    || url.port
    || url.username
    || url.password
    || !url.pathname.startsWith(allowedPrefix)
    || url.pathname.includes('\\')
  ) {
    throw new ApiError(400, 'Image URL is not an approved Cloudinary asset.', [], 'INVALID_IMAGE_URL');
  }

  return url;
}

async function streamCloudinaryImage(value, res) {
  const imageUrl = getCloudinaryImageUrl(value);
  let upstream;
  try {
    upstream = await fetch(imageUrl, {
      redirect: 'error',
      headers: { accept: 'image/*' },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(502, 'Image provider is temporarily unavailable.', [], 'IMAGE_PROVIDER_UNAVAILABLE');
  }

  if (!upstream.ok || !upstream.body) {
    throw new ApiError(upstream.status === 404 ? 404 : 502, 'Image could not be loaded.', [], 'IMAGE_UNAVAILABLE');
  }

  const contentType = upstream.headers.get('content-type')?.split(';', 1)[0].trim() || '';
  if (!IMAGE_CONTENT_TYPE.test(contentType)) {
    await upstream.body.cancel();
    throw new ApiError(502, 'Image provider returned an unsupported file.', [], 'INVALID_IMAGE_RESPONSE');
  }

  res.status(200);
  res.set({
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    'Cross-Origin-Resource-Policy': 'same-site',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  const contentLength = upstream.headers.get('content-length');
  const etag = upstream.headers.get('etag');
  if (contentLength) res.set('Content-Length', contentLength);
  if (etag) res.set('ETag', etag);

  try {
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.destroyed) throw error;
  }
}

module.exports = { streamCloudinaryImage };
