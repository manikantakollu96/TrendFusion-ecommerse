const mongoose = require('mongoose');

const { Schema } = mongoose;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and single hyphens'],
      maxlength: 100,
    },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    audience: { type: String, enum: ['MEN', 'WOMEN', 'KIDS'], required: true },
    imageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, min: 0, max: 100000, default: 0 },
  },
  { timestamps: true, collection: 'categories' },
);

categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ parent: 1, isActive: 1, sortOrder: 1 });
categorySchema.index({ audience: 1, parent: 1, isActive: 1, sortOrder: 1 });

module.exports = mongoose.models.Category || mongoose.model('Category', categorySchema);
