const service = require('./admin.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

const dashboardAnalytics = asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboardAnalytics()));
const listSellers = asyncHandler(async (req, res) => sendSuccess(res, await service.listSellers(req.validatedQuery)));
const getSeller = asyncHandler(async (req, res) => sendSuccess(res, { seller: await service.getSeller(req.validatedParams.sellerProfileId) }));
const approveSeller = asyncHandler(async (req, res) => sendSuccess(res, { seller: await service.changeSellerStatus(req.validatedParams.sellerProfileId, req.auth.userId, 'approve', req.validatedBody.reason) }));
const rejectSeller = asyncHandler(async (req, res) => sendSuccess(res, { seller: await service.changeSellerStatus(req.validatedParams.sellerProfileId, req.auth.userId, 'reject', req.validatedBody.reason) }));
const suspendSeller = asyncHandler(async (req, res) => sendSuccess(res, { seller: await service.changeSellerStatus(req.validatedParams.sellerProfileId, req.auth.userId, 'suspend', req.validatedBody.reason) }));
const reactivateSeller = asyncHandler(async (req, res) => sendSuccess(res, { seller: await service.changeSellerStatus(req.validatedParams.sellerProfileId, req.auth.userId, 'reactivate', req.validatedBody.reason) }));
const listUsers = asyncHandler(async (req, res) => sendSuccess(res, await service.listUsers(req.validatedQuery)));
const disableUser = asyncHandler(async (req, res) => sendSuccess(res, { user: await service.changeUserStatus(req.validatedParams.userId, req.auth.userId, 'disabled', req.validatedBody.reason) }));
const enableUser = asyncHandler(async (req, res) => sendSuccess(res, { user: await service.changeUserStatus(req.validatedParams.userId, req.auth.userId, 'active', req.validatedBody.reason) }));
const listProducts = asyncHandler(async (req, res) => sendSuccess(res, await service.listAdminProducts(req.validatedQuery)));
const removeProduct = asyncHandler(async (req, res) => sendSuccess(res, await service.removeProduct(req.validatedParams.productId, req.auth.userId, req.validatedBody.reason)));
const listBanners = asyncHandler(async (req, res) => sendSuccess(res, await service.listBanners(req.validatedQuery)));
const getBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await service.getBanner(req.validatedParams.bannerId) }));
const createBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await service.createBanner(req.validatedBody, req.auth.userId) }, 201));
const updateBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await service.updateBanner(req.validatedParams.bannerId, req.validatedBody, req.auth.userId) }));
const activateBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await service.setBannerActive(req.validatedParams.bannerId, req.auth.userId, true) }));
const deactivateBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await service.setBannerActive(req.validatedParams.bannerId, req.auth.userId, false) }));
const deleteBanner = asyncHandler(async (req, res) => sendSuccess(res, await service.deleteBanner(req.validatedParams.bannerId, req.auth.userId)));
const listCoupons = asyncHandler(async (req, res) => sendSuccess(res, await service.listCoupons(req.validatedQuery)));
const getCoupon = asyncHandler(async (req, res) => sendSuccess(res, { coupon: await service.getCoupon(req.validatedParams.couponId) }));
const createCoupon = asyncHandler(async (req, res) => sendSuccess(res, { coupon: await service.createCoupon(req.validatedBody, req.auth.userId) }, 201));
const updateCoupon = asyncHandler(async (req, res) => sendSuccess(res, { coupon: await service.updateCoupon(req.validatedParams.couponId, req.validatedBody, req.auth.userId) }));
const disableCoupon = asyncHandler(async (req, res) => sendSuccess(res, { coupon: await service.disableCoupon(req.validatedParams.couponId, req.auth.userId) }));
const couponUsage = asyncHandler(async (req, res) => sendSuccess(res, await service.getCouponUsage(req.validatedParams.couponId)));

module.exports = {
  dashboardAnalytics, listSellers, getSeller, approveSeller, rejectSeller, suspendSeller, reactivateSeller,
  listUsers, disableUser, enableUser, listProducts, removeProduct, listBanners, getBanner, createBanner,
  updateBanner, activateBanner, deactivateBanner, deleteBanner, listCoupons, getCoupon, createCoupon,
  updateCoupon, disableCoupon, couponUsage,
};
