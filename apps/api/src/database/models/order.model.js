const mongoose = require('mongoose');

const { Schema } = mongoose;

const orderAddressSchema = new Schema(
  {
    recipientName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    line1: { type: String, required: true, trim: true, maxlength: 160 },
    line2: { type: String, trim: true, maxlength: 160, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
  },
  { _id: false },
);

const orderItemSchema = new Schema(
  {
    seller: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    productName: { type: String, required: true, trim: true, maxlength: 180 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 64 },
    size: { type: String, trim: true, maxlength: 40, default: '' },
    color: { type: String, trim: true, maxlength: 50, default: '' },
    imageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    regularUnitPriceMinorUnits: { type: Number, min: 0, max: 10000000000, validate: Number.isInteger, default: null },
    unitPriceMinorUnits: { type: Number, required: true, min: 0, max: 10000000000, validate: Number.isInteger },
    discountPerUnitMinorUnits: { type: Number, min: 0, max: 10000000000, validate: Number.isInteger, default: 0 },
    quantity: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger },
    lineTotalMinorUnits: { type: Number, required: true, min: 0, max: 100000000000, validate: Number.isInteger },
    fulfillmentStatus: { type: String, enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'], default: 'PENDING' },
    trackingNumber: { type: String, trim: true, maxlength: 120, default: '' },
  },
  { _id: true },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 40 },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(items) => items.length > 0 && items.length <= 200, 'An order must contain 1 to 200 line items'],
    },
    shippingAddress: { type: orderAddressSchema, required: true },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3, match: [/^[A-Z]{3}$/, 'Use an ISO 4217 currency code'] },
    subtotalMinorUnits: { type: Number, required: true, min: 0, max: 100000000000, validate: Number.isInteger },
    discountTotalMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    itemDiscountTotalMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    couponDiscountMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    shippingTotalMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    taxTotalMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    grandTotalMinorUnits: { type: Number, required: true, min: 0, max: 100000000000, validate: Number.isInteger },
    couponCode: { type: String, uppercase: true, trim: true, maxlength: 40, default: '' },
    status: { type: String, enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'pending_payment', 'paid', 'processing', 'partially_shipped', 'shipped', 'delivered', 'cancelled', 'refunded'], default: 'PENDING', required: true },
    paymentStatus: { type: String, enum: ['pending', 'authorized', 'paid', 'failed', 'partially_refunded', 'refunded'], default: 'pending', required: true },
    paymentMethod: { type: String, enum: ['COD', 'RAZORPAY'], required: true },
    paymentProvider: { type: String, trim: true, maxlength: 40, default: '' },
    paymentOrderId: { type: String, trim: true, maxlength: 100, default: '' },
    paymentId: { type: String, trim: true, maxlength: 100, default: '' },
    paymentReference: { type: String, trim: true, maxlength: 160, default: '' },
    paidAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'orders', optimisticConcurrency: true },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ 'items.seller': 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ couponCode: 1, paymentStatus: 1, status: 1 });

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
