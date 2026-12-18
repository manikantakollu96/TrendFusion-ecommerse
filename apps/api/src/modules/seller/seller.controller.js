const service = require('./seller.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');
const cloudinaryUpload = require('./cloudinary-upload.service');

const dashboardSummary = asyncHandler(async (req, res) => {
  const summary = await service.getDashboardSummary(req.sellerProfile._id);
  return sendSuccess(res, summary);
});

const getProfile = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.getProfile(req.sellerProfile));
});

const updateProfile = asyncHandler(async (req, res) => {
  const profile = await service.updateProfile(req.sellerProfile, req.auth.userId, req.validatedBody);
  return sendSuccess(res, { profile });
});

const updateShopLogo = asyncHandler(async (req, res) => {
  const profile = await service.updateShopLogo(req.sellerProfile, req.validatedBody.logoUrl);
  return sendSuccess(res, { profile });
});

const createProductUploadSignature = asyncHandler(async (req, res) => {
  return sendSuccess(res, cloudinaryUpload.createProductUploadSignature(req.sellerProfile._id));
});

module.exports = { dashboardSummary, getProfile, updateProfile, updateShopLogo, createProductUploadSignature };
