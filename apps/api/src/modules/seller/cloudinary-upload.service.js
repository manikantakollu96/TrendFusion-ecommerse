const crypto = require('node:crypto');
const { getEnv } = require('../../config/env');
const { ApiError } = require('../../utils/api-error');

function createProductUploadSignature(sellerId) {
  const { cloudName, apiKey, apiSecret, configured } = getEnv().cloudinary;
  if (!configured) throw new ApiError(503, 'Image uploads are not configured.', [], 'CLOUDINARY_NOT_CONFIGURED');

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `trendfusion/products/${sellerId}`;
  const canonical = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto.createHash('sha1').update(`${canonical}${apiSecret}`).digest('hex');
  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
  };
}

module.exports = { createProductUploadSignature };
