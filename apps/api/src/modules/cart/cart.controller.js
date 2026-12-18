const service = require('./cart.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

module.exports = {
  getCart: asyncHandler(async (req, res) => sendSuccess(res, await service.getCart(req.auth.userId))),
  addItem: asyncHandler(async (req, res) => sendSuccess(res, await service.addItem(req.auth.userId, req.validatedBody))),
  updateItem: asyncHandler(async (req, res) => sendSuccess(res, await service.updateItem(req.auth.userId, req.validatedParams.productId, req.validatedParams.variantId, req.validatedBody.quantity))),
  removeItem: asyncHandler(async (req, res) => sendSuccess(res, await service.removeItem(req.auth.userId, req.validatedParams.productId, req.validatedParams.variantId))),
  clearCart: asyncHandler(async (req, res) => sendSuccess(res, await service.clearCart(req.auth.userId))),
};
