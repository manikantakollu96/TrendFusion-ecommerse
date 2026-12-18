const mongoose = require('mongoose');

const { Schema } = mongoose;

const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger },
  },
  { _id: false },
);

const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: {
      type: [cartItemSchema],
      default: [],
      validate: [
        { validator: (items) => items.length <= 100, message: 'A cart may contain at most 100 distinct items' },
        { validator: (items) => new Set(items.map((item) => `${item.product}:${item.variantId}`)).size === items.length, message: 'A variant may appear only once in a cart' },
      ],
    },
    couponCode: { type: String, uppercase: true, trim: true, maxlength: 40, default: '' },
  },
  { timestamps: true, collection: 'carts', optimisticConcurrency: true },
);

cartSchema.index({ updatedAt: -1 });

module.exports = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
