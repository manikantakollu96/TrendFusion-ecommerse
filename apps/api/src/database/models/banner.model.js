const mongoose = require('mongoose');

const { Schema } = mongoose;

const changeHistorySchema = new Schema(
  {
    action: { type: String, enum: ['created', 'updated', 'activated', 'deactivated', 'deleted'], required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
    summary: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false },
);

const bannerSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    imageUrl: { type: String, required: true, trim: true, maxlength: 2048, match: [/^https:\/\//i, 'Banner image URL must use HTTPS'] },
    targetUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    placement: { type: String, enum: ['home_hero', 'home_secondary', 'category'], required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, min: 0, max: 100000, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    changeHistory: { type: [changeHistorySchema], default: [], validate: (history) => history.length <= 50 },
  },
  { timestamps: true, collection: 'banners' },
);

bannerSchema.pre('validate', function validateBanner(next) {
  if (this.endsAt && this.startsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'End time must be later than start time');
  }
  if (this.placement === 'category' && !this.category) {
    this.invalidate('category', 'Category placement requires a category');
  }
  next();
});

bannerSchema.index({ placement: 1, isActive: 1, startsAt: 1, endsAt: 1, sortOrder: 1 });
bannerSchema.index({ deletedAt: 1, placement: 1, isActive: 1, sortOrder: 1 });
bannerSchema.index({ title: 'text' }, { name: 'banner_text_search' });

module.exports = mongoose.models.Banner || mongoose.model('Banner', bannerSchema);
