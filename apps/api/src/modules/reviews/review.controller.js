const service = require('./review.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

module.exports = {
  createReview: asyncHandler(async (req, res) => sendSuccess(res, { review: await service.createReview(req.auth.userId, req.validatedBody) }, 201)),
  updateReview: asyncHandler(async (req, res) => sendSuccess(res, { review: await service.updateReview(req.auth.userId, req.validatedParams.reviewId, req.validatedBody) })),
  listProductReviews: asyncHandler(async (req, res) => sendSuccess(res, await service.listProductReviews(req.validatedParams.productId, req.validatedQuery))),
  listOwnReviews: asyncHandler(async (req, res) => sendSuccess(res, await service.listOwnReviews(req.auth.userId, req.validatedQuery))),
};
