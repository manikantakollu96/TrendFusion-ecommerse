const service = require('./customer.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

module.exports = {
  getProfile: asyncHandler(async (req, res) => sendSuccess(res, { profile: await service.getProfile(req.auth.userId) })),
  updateProfile: asyncHandler(async (req, res) => sendSuccess(res, { profile: await service.updateProfile(req.auth.userId, req.validatedBody) })),
  updateMobile: asyncHandler(async (req, res) => sendSuccess(res, { profile: await service.updateMobile(req.auth.userId, req.validatedBody.phone) })),
  listAddresses: asyncHandler(async (req, res) => sendSuccess(res, await service.listAddresses(req.auth.userId))),
  addAddress: asyncHandler(async (req, res) => sendSuccess(res, await service.addAddress(req.auth.userId, req.validatedBody), 201)),
  updateAddress: asyncHandler(async (req, res) => sendSuccess(res, await service.updateAddress(req.auth.userId, req.validatedParams.addressId, req.validatedBody))),
  deleteAddress: asyncHandler(async (req, res) => sendSuccess(res, await service.deleteAddress(req.auth.userId, req.validatedParams.addressId))),
  setDefaultAddress: asyncHandler(async (req, res) => sendSuccess(res, await service.setDefaultAddress(req.auth.userId, req.validatedParams.addressId))),
};
