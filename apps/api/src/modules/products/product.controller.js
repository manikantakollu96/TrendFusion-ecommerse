const service = require('./product.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

const createSellerProduct = asyncHandler(async (req, res) => {
  const product = await service.createSellerProduct(req.auth.sellerProfileId, req.validatedBody);
  return sendSuccess(res, { product }, 201);
});

const listSellerProducts = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.listSellerProducts(req.auth.sellerProfileId, req.validatedQuery));
});

const getSellerProduct = asyncHandler(async (req, res) => {
  return sendSuccess(res, { product: await service.getSellerProduct(req.ownedProduct) });
});

const updateSellerProduct = asyncHandler(async (req, res) => {
  const product = await service.updateSellerProduct(req.ownedProduct, req.auth.userId, req.validatedBody);
  return sendSuccess(res, { product });
});

const deleteSellerProduct = asyncHandler(async (req, res) => {
  const result = await service.softDeleteSellerProduct(req.ownedProduct, req.auth.userId);
  return sendSuccess(res, result);
});

const updateVariantStock = asyncHandler(async (req, res) => {
  const product = await service.updateVariantStock(req.ownedProduct, req.validatedParams.variantId, req.validatedBody.stock);
  return sendSuccess(res, { product });
});

const listPublicProducts = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.listPublicProducts(req.validatedQuery));
});

const listCategories = asyncHandler(async (req, res) => {
  return sendSuccess(res, { categories: await service.getPublicCategories(req.validatedQuery.audience) });
});

const getPublicProduct = asyncHandler(async (req, res) => {
  return sendSuccess(res, { product: await service.getPublicProduct(req.validatedParams.slug) });
});

const listPendingProducts = asyncHandler(async (req, res) => {
  return sendSuccess(res, await service.listPendingProducts(req.validatedQuery));
});

const reviewProduct = asyncHandler(async (req, res) => {
  const reviewed = await service.reviewProduct(req.validatedParams.productId, req.auth.userId, req.validatedBody);
  return sendSuccess(res, { product: reviewed });
});

const setFeaturedProduct = asyncHandler(async (req, res) => {
  const product = await service.setFeaturedProduct(req.validatedParams.productId, req.validatedBody.isFeatured);
  return sendSuccess(res, { product });
});

module.exports = {
  createSellerProduct,
  listSellerProducts,
  getSellerProduct,
  updateSellerProduct,
  deleteSellerProduct,
  updateVariantStock,
  listPublicProducts,
  listCategories,
  getPublicProduct,
  listPendingProducts,
  reviewProduct,
  setFeaturedProduct,
};
