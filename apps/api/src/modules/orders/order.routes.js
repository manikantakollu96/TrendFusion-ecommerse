const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole, requireApprovedSeller } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./order.schemas');
const controller = require('./order.controller');

const customerRouter = express.Router();
customerRouter.use(authenticate, requireRole('USER'));
customerRouter.get('/available-coupons', controller.listAvailableCoupons);
customerRouter.post('/checkout/quote', validateRequest({ body: schemas.quoteSchema }), controller.quoteCheckout);
customerRouter.post('/checkout', validateRequest({ body: schemas.checkoutSchema }), controller.checkout);
customerRouter.get('/', validateRequest({ query: schemas.orderListQuerySchema }), controller.listCustomerOrders);
customerRouter.get('/:orderId', validateRequest({ params: schemas.orderIdParamsSchema }), controller.getCustomerOrder);
customerRouter.post('/:orderId/reorder', validateRequest({ params: schemas.orderIdParamsSchema }), controller.reorderCustomerOrder);
customerRouter.post('/:orderId/cancel', validateRequest({ params: schemas.orderIdParamsSchema }), controller.cancelCustomerOrder);
customerRouter.post('/:orderId/payment/verify', validateRequest({ params: schemas.orderIdParamsSchema, body: schemas.verifyPaymentSchema }), controller.verifyPayment);

const sellerRouter = express.Router();
sellerRouter.use(authenticate, requireRole('SELLER'), requireApprovedSeller);
sellerRouter.get('/', validateRequest({ query: schemas.orderListQuerySchema }), controller.listSellerOrders);
sellerRouter.patch('/:orderId/items/:itemId/status', validateRequest({ params: schemas.orderItemParamsSchema, body: schemas.sellerStatusSchema }), controller.updateSellerFulfillment);

const adminRouter = express.Router();
adminRouter.use(authenticate, requireRole('ADMIN'));
adminRouter.get('/', validateRequest({ query: schemas.orderListQuerySchema }), controller.listAdminOrders);
adminRouter.get('/:orderId', validateRequest({ params: schemas.orderIdParamsSchema }), controller.getAdminOrder);

module.exports = { customerRouter, sellerRouter, adminRouter };
