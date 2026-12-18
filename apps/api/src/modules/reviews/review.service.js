const mongoose = require('mongoose');
const { Review, Order, Product, SellerProfile } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');

function fail(status, message, code) { throw new ApiError(status, message, [], code); }
function reviewDto(review) {
  return {
    id: String(review._id), productId: String(review.product), orderId: review.order ? String(review.order) : null,
    rating: review.rating, title: review.title, body: review.body, verifiedPurchase: review.verifiedPurchase,
    status: review.status, sellerReply: review.sellerReply, sellerRepliedAt: review.sellerRepliedAt,
    user: review.user && review.user.name ? { id: String(review.user._id), name: review.user.name } : { id: String(review.user) },
    createdAt: review.createdAt, updatedAt: review.updatedAt,
  };
}

async function ensureDeliveredPurchase(userId, productId, orderId, session) {
  const order = await Order.findOne({
    _id: orderId, user: userId, status: { $ne: 'CANCELLED' },
    items: { $elemMatch: { product: productId, fulfillmentStatus: 'DELIVERED' } },
  }).select('_id').session(session);
  if (!order) fail(403, 'A delivered purchase of this product is required to review it.', 'VERIFIED_PURCHASE_REQUIRED');
}

async function recalculateProductRating(productId, session) {
  const [summary] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), status: 'published' } },
    { $group: { _id: '$product', ratingAverage: { $avg: '$rating' }, ratingCount: { $sum: 1 } } },
  ]).session(session);
  await Product.updateOne({ _id: productId }, { $set: {
    ratingAverage: summary ? Math.round(summary.ratingAverage * 100) / 100 : 0,
    ratingCount: summary?.ratingCount || 0,
  } }, { session });
}

async function createReview(userId, input) {
  const session = await mongoose.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      await ensureDeliveredPurchase(userId, input.productId, input.orderId, session);
      if (!await Product.exists({ _id: input.productId }).session(session)) fail(404, 'Product not found.', 'PRODUCT_NOT_FOUND');
      if (await Review.exists({ user: userId, product: input.productId }).session(session)) fail(409, 'You have already reviewed this product.', 'REVIEW_ALREADY_EXISTS');
      const review = new Review({ ...input, user: userId, product: input.productId, order: input.orderId, verifiedPurchase: true, status: 'published' });
      await review.save({ session });
      await recalculateProductRating(input.productId, session);
      created = review;
    });
    return reviewDto(created);
  } catch (error) {
    if (error.code === 11000) fail(409, 'You have already reviewed this product.', 'REVIEW_ALREADY_EXISTS');
    throw error;
  } finally { await session.endSession(); }
}

async function updateReview(userId, reviewId, input) {
  const session = await mongoose.startSession();
  let updated;
  try {
    await session.withTransaction(async () => {
      const review = await Review.findOne({ _id: reviewId, user: userId }).session(session);
      if (!review) fail(404, 'Review not found.', 'REVIEW_NOT_FOUND');
      for (const [key, value] of Object.entries(input)) review[key] = value;
      await review.save({ session });
      await recalculateProductRating(review.product, session);
      updated = review;
    });
    return reviewDto(updated);
  } finally { await session.endSession(); }
}

async function listProductReviews(productId, query) {
  const productIsPublic = await Product.exists({ _id: productId, deletedAt: null, approvalStatus: 'approved', isPublished: true });
  const product = productIsPublic ? await Product.findById(productId).select('seller ratingAverage ratingCount').lean() : null;
  if (!product || !await SellerProfile.exists({ _id: product.seller, approvalStatus: 'approved' })) fail(404, 'Published product not found.', 'PRODUCT_NOT_FOUND');
  const filter = { product: productId, status: 'published' };
  const sort = query.sort === 'oldest' ? { createdAt: 1, _id: 1 }
    : query.sort === 'highest_rating' ? { rating: -1, createdAt: -1 }
      : query.sort === 'lowest_rating' ? { rating: 1, createdAt: -1 } : { createdAt: -1, _id: -1 };
  const [reviews, total] = await Promise.all([
    Review.find(filter).populate('user', 'name').sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Review.countDocuments(filter),
  ]);
  return {
    items: reviews.map(reviewDto), ratingAverage: product.ratingAverage, ratingCount: product.ratingCount,
    pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
}

async function listOwnReviews(userId, query) {
  const sort = query.sort === 'oldest' ? { createdAt: 1 } : query.sort === 'highest_rating' ? { rating: -1, createdAt: -1 }
    : query.sort === 'lowest_rating' ? { rating: 1, createdAt: -1 } : { createdAt: -1 };
  const [reviews, total] = await Promise.all([
    Review.find({ user: userId }).populate('user', 'name').sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Review.countDocuments({ user: userId }),
  ]);
  return { items: reviews.map(reviewDto), pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
}

module.exports = { createReview, updateReview, listProductReviews, listOwnReviews };
