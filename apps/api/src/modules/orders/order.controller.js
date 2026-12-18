const service = require('./order.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

const listAvailableCoupons = asyncHandler(async (req, res) => sendSuccess(res, await service.listAvailableCoupons()));
const quoteCheckout = asyncHandler(async (req, res) => sendSuccess(res, await service.quoteCheckout(req.auth.userId, req.validatedBody.couponCode)));
const checkout = asyncHandler(async (req, res) => sendSuccess(res, await service.checkout(req.auth.userId, req.validatedBody), 201));
const listCustomerOrders = asyncHandler(async (req, res) => sendSuccess(res, await service.listCustomerOrders(req.auth.userId, req.validatedQuery)));
const getCustomerOrder = asyncHandler(async (req, res) => sendSuccess(res, { order: await service.getCustomerOrder(req.auth.userId, req.validatedParams.orderId) }));
const reorderCustomerOrder = asyncHandler(async (req, res) => sendSuccess(res, await service.reorderCustomerOrder(req.auth.userId, req.validatedParams.orderId)));
const cancelCustomerOrder = asyncHandler(async (req, res) => sendSuccess(res, { order: await service.cancelCustomerOrder(req.auth.userId, req.validatedParams.orderId) }));
const verifyPayment = asyncHandler(async (req, res) => sendSuccess(res, { order: await service.confirmRazorpayPayment(req.auth.userId, req.validatedParams.orderId, req.validatedBody) }));
const listSellerOrders = asyncHandler(async (req, res) => sendSuccess(res, await service.listSellerOrders(req.auth.sellerProfileId, req.validatedQuery)));
const updateSellerFulfillment = asyncHandler(async (req, res) => sendSuccess(res, { order: await service.updateSellerFulfillment(req.auth.sellerProfileId, req.validatedParams.orderId, req.validatedParams.itemId, req.validatedBody) }));
const listAdminOrders = asyncHandler(async (req, res) => sendSuccess(res, await service.listAdminOrders(req.validatedQuery)));
const getAdminOrder = asyncHandler(async (req, res) => sendSuccess(res, { order: await service.getAdminOrder(req.validatedParams.orderId) }));

module.exports = { listAvailableCoupons, quoteCheckout, checkout, listCustomerOrders, getCustomerOrder, reorderCustomerOrder, cancelCustomerOrder, verifyPayment, listSellerOrders, updateSellerFulfillment, listAdminOrders, getAdminOrder };
