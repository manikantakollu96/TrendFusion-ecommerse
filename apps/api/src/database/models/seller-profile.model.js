const mongoose = require('mongoose');

const { Schema } = mongoose;

const storeAddressSchema = new Schema(
  {
    line1: { type: String, required: true, trim: true, maxlength: 160 },
    line2: { type: String, trim: true, maxlength: 160, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2, match: /^[A-Z]{2}$/ },
  },
  { _id: false },
);

const approvalHistorySchema = new Schema(
  {
    fromStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended', 'pending_reapproval'], required: true },
    toStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended', 'pending_reapproval'], required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
    reason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false },
);

const sellerProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    storeName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and single hyphens'],
      maxlength: 100,
    },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended', 'pending_reapproval'],
      default: 'pending',
      required: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    contactEmail: { type: String, lowercase: true, trim: true, maxlength: 254, default: '' },
    contactPhone: { type: String, trim: true, maxlength: 30, default: '' },
    logoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    gstNumber: {
      type: String,
      uppercase: true,
      trim: true,
      minlength: 15,
      maxlength: 15,
      match: [/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN'],
    },
    storeAddress: { type: storeAddressSchema, default: undefined },
    approvalStatusChangedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvalStatusChangedAt: { type: Date, default: null },
    approvalHistory: {
      type: [approvalHistorySchema],
      default: [],
      validate: (history) => history.length <= 50,
    },
  },
  { timestamps: true, collection: 'sellerProfiles', optimisticConcurrency: true },
);

sellerProfileSchema.index({ slug: 1 }, { unique: true });
sellerProfileSchema.index({ approvalStatus: 1, createdAt: 1 });
sellerProfileSchema.index({ gstNumber: 1 }, { unique: true, sparse: true });

module.exports = mongoose.models.SellerProfile || mongoose.model('SellerProfile', sellerProfileSchema);
