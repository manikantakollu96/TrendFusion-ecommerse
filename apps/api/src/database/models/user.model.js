const mongoose = require('mongoose');

const { Schema } = mongoose;

const addressSchema = new Schema(
  {
    label: { type: String, enum: ['Home', 'Office', 'Other'], default: 'Home' },
    recipientName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    line1: { type: String, required: true, trim: true, maxlength: 160 },
    line2: { type: String, trim: true, maxlength: 160, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const statusHistorySchema = new Schema(
  {
    fromStatus: { type: String, enum: ['active', 'disabled'], required: true },
    toStatus: { type: String, enum: ['active', 'disabled'], required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
    reason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    passwordHash: { type: String, required: true, select: false, minlength: 20 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    role: { type: String, enum: ['USER', 'SELLER', 'ADMIN'], default: 'USER', required: true },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', required: true },
    statusChangedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    statusChangedAt: { type: Date, default: null },
    statusHistory: { type: [statusHistorySchema], default: [], validate: (history) => history.length <= 50 },
    emailVerifiedAt: { type: Date, default: null },
    emailOtpHash: { type: String, select: false, default: null },
    emailOtpExpiresAt: { type: Date, select: false, default: null },
    emailOtpAttempts: { type: Number, min: 0, max: 5, default: 0, select: false },
    emailOtpSentAt: { type: Date, default: null, select: false },
    passwordResetOtpHash: { type: String, select: false, default: null },
    passwordResetOtpExpiresAt: { type: Date, select: false, default: null },
    passwordResetOtpAttempts: { type: Number, min: 0, max: 5, default: 0, select: false },
    passwordResetOtpSentAt: { type: Date, default: null, select: false },
    addresses: {
      type: [addressSchema],
      default: [],
      validate: {
        validator(addresses) {
          return addresses.filter((address) => address.isDefault).length <= 1;
        },
        message: 'Only one address may be the default address',
      },
    },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users', minimize: false },
);

userSchema.index({ status: 1, createdAt: -1 });
userSchema.index({ role: 1, status: 1, createdAt: -1 });
userSchema.index({ name: 'text', email: 'text' }, { name: 'user_text_search' });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
