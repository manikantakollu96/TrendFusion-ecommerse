const service = require('./wishlist.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

module.exports = {
  getWishlist: asyncHandler(async (req, res) => sendSuccess(res, await service.getWishlist(req.auth.userId, req.validatedQuery))),
  addProduct: asyncHandler(async (req, res) => sendSuccess(res, await service.addProduct(req.auth.userId, req.validatedParams.productId))),
  removeProduct: asyncHandler(async (req, res) => sendSuccess(res, await service.removeProduct(req.auth.userId, req.validatedParams.productId))),
};
