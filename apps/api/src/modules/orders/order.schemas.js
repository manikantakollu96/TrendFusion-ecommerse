const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const pagination = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const orderIdParamsSchema = z.object({ orderId: objectId }).strict();
const orderItemParamsSchema = z.object({ orderId: objectId, itemId: objectId }).strict();
const checkoutSchema = z.object({
  addressId: objectId,
  paymentMethod: z.enum(['COD', 'RAZORPAY']),
  couponCode: z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9_-]+$/).optional(),
}).strict();
const quoteSchema = z.object({ couponCode: z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9_-]+$/).optional() }).strict();
const razorpaySignatureSchema = z.object({
  razorpayOrderId: z.string().trim().min(3).max(100),
  razorpayPaymentId: z.string().trim().min(3).max(100),
  razorpaySignature: z.string().trim().regex(/^[a-f\d]{64}$/i),
}).strict();
const simulatedPaymentSchema = z.object({ simulationResult: z.enum(['success', 'failure']) }).strict();
const verifyPaymentSchema = z.union([razorpaySignatureSchema, simulatedPaymentSchema]);
const sellerStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED']),
  trackingNumber: z.string().trim().max(120).optional(),
}).strict();
const orderListQuerySchema = z.object({
  ...pagination,
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']).optional(),
  q: z.string().trim().min(1).max(40).optional(),
  sort: z.enum(['latest', 'oldest']).default('latest'),
}).strict();

module.exports = { orderIdParamsSchema, orderItemParamsSchema, checkoutSchema, quoteSchema, verifyPaymentSchema, sellerStatusSchema, orderListQuerySchema };
