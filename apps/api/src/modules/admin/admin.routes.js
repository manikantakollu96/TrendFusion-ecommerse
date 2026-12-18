const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./admin.schemas');
const controller = require('./admin.controller');

const router = express.Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/dashboard/analytics', controller.dashboardAnalytics);

router.get('/sellers', validateRequest({ query: schemas.sellerListQuerySchema }), controller.listSellers);
router.get('/sellers/:sellerProfileId', validateRequest({ params: schemas.sellerIdParamsSchema }), controller.getSeller);
router.patch('/sellers/:sellerProfileId/approve', validateRequest({ params: schemas.sellerIdParamsSchema, body: schemas.approveSellerSchema }), controller.approveSeller);
router.patch('/sellers/:sellerProfileId/reject', validateRequest({ params: schemas.sellerIdParamsSchema, body: schemas.rejectSellerSchema }), controller.rejectSeller);
router.patch('/sellers/:sellerProfileId/suspend', validateRequest({ params: schemas.sellerIdParamsSchema, body: schemas.suspendSellerSchema }), controller.suspendSeller);
router.patch('/sellers/:sellerProfileId/reactivate', validateRequest({ params: schemas.sellerIdParamsSchema, body: schemas.reactivateSellerSchema }), controller.reactivateSeller);

router.get('/users', validateRequest({ query: schemas.userListQuerySchema }), controller.listUsers);
router.patch('/users/:userId/disable', validateRequest({ params: schemas.userIdParamsSchema, body: schemas.disableUserSchema }), controller.disableUser);
router.patch('/users/:userId/enable', validateRequest({ params: schemas.userIdParamsSchema, body: schemas.enableUserSchema }), controller.enableUser);

router.get('/products', validateRequest({ query: schemas.adminProductListQuerySchema }), controller.listProducts);
router.delete('/products/:productId', validateRequest({ params: schemas.productIdParamsSchema, body: schemas.removeProductSchema }), controller.removeProduct);

router.get('/banners', validateRequest({ query: schemas.bannerListQuerySchema }), controller.listBanners);
router.post('/banners', validateRequest({ body: schemas.createBannerSchema }), controller.createBanner);
router.get('/banners/:bannerId', validateRequest({ params: schemas.bannerIdParamsSchema }), controller.getBanner);
router.patch('/banners/:bannerId', validateRequest({ params: schemas.bannerIdParamsSchema, body: schemas.updateBannerSchema }), controller.updateBanner);
router.patch('/banners/:bannerId/activate', validateRequest({ params: schemas.bannerIdParamsSchema }), controller.activateBanner);
router.patch('/banners/:bannerId/deactivate', validateRequest({ params: schemas.bannerIdParamsSchema }), controller.deactivateBanner);
router.delete('/banners/:bannerId', validateRequest({ params: schemas.bannerIdParamsSchema }), controller.deleteBanner);

router.get('/coupons', validateRequest({ query: schemas.couponListQuerySchema }), controller.listCoupons);
router.post('/coupons', validateRequest({ body: schemas.createCouponSchema }), controller.createCoupon);
router.get('/coupons/:couponId', validateRequest({ params: schemas.couponIdParamsSchema }), controller.getCoupon);
router.patch('/coupons/:couponId', validateRequest({ params: schemas.couponIdParamsSchema, body: schemas.updateCouponSchema }), controller.updateCoupon);
router.patch('/coupons/:couponId/disable', validateRequest({ params: schemas.couponIdParamsSchema }), controller.disableCoupon);
router.get('/coupons/:couponId/usage', validateRequest({ params: schemas.couponIdParamsSchema }), controller.couponUsage);

module.exports = router;
