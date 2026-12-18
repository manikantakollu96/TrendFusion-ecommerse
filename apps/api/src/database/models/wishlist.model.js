const mongoose = require('mongoose');

const { Schema } = mongoose;

// One document per saved product keeps wishlist growth independent of a single document's 16 MB limit.
const wishlistSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  },
  { timestamps: true, collection: 'wishlists' },
);

wishlistSchema.index({ user: 1, product: 1 }, { unique: true });
wishlistSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);
