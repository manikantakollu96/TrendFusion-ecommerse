const mongoose = require('mongoose');

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    body: { type: String, required: true, trim: true, minlength: 5, maxlength: 3000 },
    verifiedPurchase: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'published', 'rejected'], default: 'pending', required: true },
    sellerReply: { type: String, trim: true, maxlength: 1000, default: '' },
    sellerRepliedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'reviews', optimisticConcurrency: true },
);

reviewSchema.index({ user: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });
reviewSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.models.Review || mongoose.model('Review', reviewSchema);
