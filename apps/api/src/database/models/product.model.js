const mongoose = require('mongoose');

const { Schema } = mongoose;

const imageSchema = new Schema(
  {
    url: { type: String, required: true, trim: true, maxlength: 2048, match: [/^https:\/\//i, 'Product images must use HTTPS'] },
    publicId: { type: String, trim: true, maxlength: 255, default: '' },
    altText: { type: String, trim: true, maxlength: 200, default: '' },
    width: { type: Number, min: 1, max: 20000, validate: (value) => value == null || Number.isInteger(value), default: null },
    height: { type: Number, min: 1, max: 20000, validate: (value) => value == null || Number.isInteger(value), default: null },
    format: { type: String, trim: true, lowercase: true, maxlength: 20, default: '' },
    position: { type: Number, min: 0, max: 11, validate: Number.isInteger, default: 0 },
  },
  { _id: false },
);

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 64 },
    size: { type: String, required: true, enum: ['S', 'M', 'L', 'XL', 'XXL', 'ONE_SIZE', '2Y', '4Y', '6Y', '8Y', '10Y', '12Y', '14Y'] },
    color: { type: String, required: true, trim: true, maxlength: 50 },
    stock: { type: Number, required: true, min: 0, max: 10000000, validate: Number.isInteger, default: 0 },
    priceMinorUnits: { type: Number, required: true, min: 1, max: 10000000000, validate: Number.isInteger },
    discountPriceMinorUnits: { type: Number, min: 1, max: 10000000000, validate: Number.isInteger, default: null },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
);

const approvalHistorySchema = new Schema(
  {
    fromStatus: { type: String, enum: ['draft', 'pending_approval', 'approved', 'rejected', 'suspended'], required: true },
    toStatus: { type: String, enum: ['draft', 'pending_approval', 'approved', 'rejected', 'suspended'], required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    seller: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true },
    audience: { type: String, enum: ['MEN', 'WOMEN', 'KIDS'], required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    subcategory: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 220 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 10000 },
    brand: { type: String, trim: true, maxlength: 100, default: '' },
    images: {
      type: [imageSchema],
      required: true,
      validate: [(images) => images.length > 0 && images.length <= 12, 'Provide between 1 and 12 product images'],
    },
    variants: {
      type: [variantSchema],
      required: true,
      validate: [
        (variants) => variants.length > 0 && variants.length <= 100,
        'A product must have 1 to 100 variants',
      ],
    },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3, match: [/^[A-Z]{3}$/, 'Use an ISO 4217 currency code'] },
    status: { type: String, enum: ['active', 'inactive', 'out_of_stock', 'archived'], default: 'out_of_stock', required: true },
    approvalStatus: {
      type: String,
      enum: ['draft', 'pending_approval', 'approved', 'rejected', 'suspended'],
      default: 'pending_approval',
      required: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    approvalHistory: { type: [approvalHistorySchema], default: [], validate: (history) => history.length <= 50 },
    isPublished: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    ratingAverage: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, validate: Number.isInteger, default: 0 },
  },
  { timestamps: true, collection: 'products', optimisticConcurrency: true },
);

productSchema.pre('validate', function normalizeProductStatus() {
  const variantKeys = this.variants
    .filter((variant) => variant.isActive)
    .map((variant) => `${variant.size}:${String(variant.color || '').trim().toLowerCase()}`);
  if (new Set(variantKeys).size !== variantKeys.length) {
    this.invalidate('variants', 'Each size and color combination must be unique within a product');
  }
  if (this.variants.some((variant) => variant.discountPriceMinorUnits != null && variant.discountPriceMinorUnits >= variant.priceMinorUnits)) {
    this.invalidate('variants', 'Discount price must be lower than the regular price');
  }
  const skuKeys = this.variants.map((variant) => String(variant.sku || '').toUpperCase());
  if (new Set(skuKeys).size !== skuKeys.length) {
    this.invalidate('variants', 'Variant SKUs must be unique within a product');
  }
  const imagePositions = this.images.map((image) => image.position);
  if (new Set(imagePositions).size !== imagePositions.length) {
    this.invalidate('images', 'Image positions must be unique');
  }

  if (this.deletedAt) {
    this.status = 'archived';
    this.isPublished = false;
  } else if (this.status !== 'inactive' && this.status !== 'archived') {
    this.status = this.variants.some((variant) => variant.isActive && variant.stock > 0) ? 'active' : 'out_of_stock';
  }
  if (this.approvalStatus !== 'approved') this.isPublished = false;
});

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ seller: 1, deletedAt: 1, createdAt: -1 });
productSchema.index({ approvalStatus: 1, createdAt: 1 });
productSchema.index({ audience: 1, category: 1, subcategory: 1, approvalStatus: 1, isPublished: 1, status: 1, createdAt: -1 });
productSchema.index({ approvalStatus: 1, isPublished: 1, status: 1, createdAt: -1 });
productSchema.index({ name: 'text', description: 'text', brand: 'text' }, { name: 'product_text_search' });
productSchema.index({ 'variants.sku': 1 }, { unique: true, name: 'unique_variant_sku' });

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
