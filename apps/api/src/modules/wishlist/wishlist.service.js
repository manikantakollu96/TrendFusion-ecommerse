const { Wishlist, Product, SellerProfile } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');

function unavailable() { throw new ApiError(404, 'Published product not found.', [], 'PRODUCT_NOT_FOUND'); }

async function getWishlist(userId, { page = 1, limit = 20 } = {}) {
  const [saved, total] = await Promise.all([
    Wishlist.find({ user: userId }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Wishlist.countDocuments({ user: userId }),
  ]);
  const products = await Product.find({ _id: { $in: saved.map((entry) => entry.product) }, deletedAt: null, approvalStatus: 'approved', isPublished: true })
    .select('name slug brand images variants currency status ratingAverage ratingCount seller')
    .populate('seller', 'storeName slug logoUrl approvalStatus').lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const items = saved.map((entry) => byId.get(String(entry.product)))
    .filter((product) => product && product.seller?.approvalStatus === 'approved').map((product) => ({
    id: String(product._id), name: product.name, slug: product.slug, brand: product.brand,
    images: product.images, currency: product.currency, status: product.status,
    variants: product.variants.filter((variant) => variant.isActive).map((variant) => ({
      id: String(variant._id), size: variant.size, color: variant.color, stock: variant.stock,
      priceMinorUnits: variant.priceMinorUnits, discountPriceMinorUnits: variant.discountPriceMinorUnits,
      available: variant.stock > 0,
    })),
    ratingAverage: product.ratingAverage, ratingCount: product.ratingCount,
    seller: product.seller ? { shopName: product.seller.storeName, slug: product.seller.slug, shopLogo: product.seller.logoUrl } : null,
  }));
  return { items, count: total, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function countWishlistItems(userId) {
  return Wishlist.countDocuments({ user: userId });
}

async function addProduct(userId, productId) {
  const product = await Product.findOne({ _id: productId, deletedAt: null, approvalStatus: 'approved', isPublished: true }).select('seller').lean();
  if (!product) unavailable();
  if (!await SellerProfile.exists({ _id: product.seller, approvalStatus: 'approved' })) unavailable();
  try { await Wishlist.create({ user: userId, product: productId }); }
  catch (error) { if (error.code !== 11000) throw error; }
  return getWishlist(userId);
}

async function removeProduct(userId, productId) {
  await Wishlist.deleteOne({ user: userId, product: productId });
  return getWishlist(userId);
}

module.exports = { getWishlist, countWishlistItems, addProduct, removeProduct };
