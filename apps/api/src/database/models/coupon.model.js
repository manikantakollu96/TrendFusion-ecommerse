const mongoose = require('mongoose');

const { Schema } = mongoose;

const changeHistorySchema = new Schema(
  {
    action: { type: String, enum: ['created', 'updated', 'disabled'], required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
    summary: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false },
);

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 3, maxlength: 40, match: [/^[A-Z0-9_-]+$/, 'Use letters, numbers, underscores, or hyphens'] },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3, match: [/^[A-Z]{3}$/, 'Use an ISO 4217 currency code'] },
    discountType: { type: String, enum: ['percent', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 1, max: 100000000000, validate: Number.isInteger },
    minimumOrderMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: 0 },
    maximumDiscountMinorUnits: { type: Number, min: 0, max: 100000000000, validate: Number.isInteger, default: null },
    usageLimit: { type: Number, min: 1, validate: Number.isInteger, default: null },
    usageCount: { type: Number, min: 0, validate: Number.isInteger, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    disabledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    disabledAt: { type: Date, default: null },
    changeHistory: { type: [changeHistorySchema], default: [], validate: (history) => history.length <= 50 },
    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    collection: 'coupons',
    validateBeforeSave: true,
  },
);

couponSchema.pre('validate', function validateCoupon() {
  if (this.expiresAt && this.startsAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiry must be later than the start time');
  }
  if (this.discountType === 'percent' && this.discountValue > 10000) {
    this.invalidate('discountValue', 'Percentage discount must be expressed in basis points and cannot exceed 10000');
  }
});

couponSchema.index({ isActive: 1, startsAt: 1, expiresAt: 1 });
couponSchema.index({ code: 'text', description: 'text' }, { name: 'coupon_text_search' });

module.exports = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
