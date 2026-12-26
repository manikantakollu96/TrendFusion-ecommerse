const mongoose = require('mongoose');
const { Cart, Product, SellerProfile } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');

function fail(status, message, code) { throw new ApiError(status, message, [], code); }

async function purchasableVariant(productId, variantId, quantity, session) {
  const product = await Product.findOne({ _id: productId, deletedAt: null, approvalStatus: 'approved', isPublished: true, status: 'active' }).session(session);
  if (!product) fail(404, 'Published product is not available.', 'PRODUCT_UNAVAILABLE');
  const seller = await SellerProfile.exists({ _id: product.seller, approvalStatus: 'approved' }).session(session);
  if (!seller) fail(409, 'Seller is not currently approved.', 'SELLER_UNAVAILABLE');
  const variant = product.variants.id(variantId);
  if (!variant || !variant.isActive) fail(404, 'Product variant is not available.', 'VARIANT_UNAVAILABLE');
  if (variant.stock < quantity) fail(409, 'Requested quantity exceeds available stock.', 'INSUFFICIENT_STOCK');
  return { product, variant };
}

async function enforceCartCurrency(cart, product, excludingProductId, session) {
  const otherProductIds = [...new Set(cart.items
    .map((item) => String(item.product))
    .filter((id) => id !== String(excludingProductId)))];
  if (!otherProductIds.length) return;
  const products = await Product.find({ _id: { $in: otherProductIds } }).select('currency').session(session);
  if (products.some((entry) => entry.currency !== product.currency)) fail(400, 'A cart can contain products in one currency only.', 'MIXED_CURRENCY_CART');
}

function currentPrice(variant) { return variant.discountPriceMinorUnits ?? variant.priceMinorUnits; }

async function getCart(userId) {
  const cart = await Cart.findOne({ user: userId }).lean();
  if (!cart || cart.items.length === 0) return { items: [], itemCount: 0, unavailableCount: 0, currency: null, mixedCurrencies: false, subtotalMinorUnits: 0, subtotalByCurrency: {}, couponCode: '' };
  const ids = [...new Set(cart.items.map((item) => String(item.product)))];
  const products = await Product.find({ _id: { $in: ids } }).select('name slug images currency status approvalStatus isPublished deletedAt seller variants').lean();
  const sellerIds = [...new Set(products.map((product) => String(product.seller)))];
  const sellers = await SellerProfile.find({ _id: { $in: sellerIds }, approvalStatus: 'approved' }).select('_id').lean();
  const approved = new Set(sellers.map((seller) => String(seller._id)));
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  const items = cart.items.map((cartItem) => {
    const product = productMap.get(String(cartItem.product));
    const variant = product?.variants.find((entry) => String(entry._id) === String(cartItem.variantId));
    const available = Boolean(product && !product.deletedAt && product.status === 'active' && product.approvalStatus === 'approved'
      && product.isPublished && approved.has(String(product.seller)) && variant?.isActive && variant.stock >= cartItem.quantity);
    const unitPrice = variant ? currentPrice(variant) : null;
    const image = product?.images?.slice().sort((a, b) => a.position - b.position)[0];
    return {
      productId: String(cartItem.product), variantId: String(cartItem.variantId), quantity: cartItem.quantity,
      productName: product?.name || 'Unavailable product', slug: product?.slug || '', sku: variant?.sku || '',
      size: variant?.size || '', color: variant?.color || '', imageUrl: image?.url || '',
      currency: product?.currency || null, unitPriceMinorUnits: unitPrice,
      lineTotalMinorUnits: unitPrice == null ? null : unitPrice * cartItem.quantity,
      stockAvailable: variant?.stock ?? 0, available,
    };
  });
  const currencies = [...new Set(items.filter((item) => item.available).map((item) => item.currency))];
  const currency = currencies.length === 1 ? currencies[0] : null;
  const subtotalByCurrency = Object.fromEntries(currencies.map((code) => [code, items
    .filter((item) => item.available && item.currency === code).reduce((sum, item) => sum + item.lineTotalMinorUnits, 0)]));
  const subtotalMinorUnits = currencies.length <= 1 ? (subtotalByCurrency[currency] || 0) : null;
  return {
    items, itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    unavailableCount: items.filter((item) => !item.available).length, currency,
    mixedCurrencies: currencies.length > 1, subtotalMinorUnits, subtotalByCurrency, couponCode: cart.couponCode || '',
  };
}

async function getItemCount(userId) {
  const cart = await Cart.findOne({ user: userId }).select('items.quantity').lean();
  return (cart?.items || []).reduce((sum, item) => sum + item.quantity, 0);
}

async function addItem(userId, { productId, variantId, quantity }) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session) || new Cart({ user: userId });
      const existing = cart.items.find((item) => String(item.product) === productId && String(item.variantId) === variantId);
      const nextQuantity = (existing?.quantity || 0) + quantity;
      if (nextQuantity > 99) fail(400, 'A variant quantity cannot exceed 99.', 'CART_QUANTITY_LIMIT');
      if (!existing && cart.items.length >= 100) fail(400, 'Cart item limit has been reached.', 'CART_ITEM_LIMIT');
      const { product } = await purchasableVariant(productId, variantId, nextQuantity, session);
      await enforceCartCurrency(cart, product, productId, session);
      if (existing) existing.quantity = nextQuantity;
      else cart.items.push({ product: productId, variantId, quantity });
      await cart.save({ session });
    });
  } catch (error) {
    if (error.code === 11000) fail(409, 'Cart was updated concurrently. Retry the request.', 'CART_CONCURRENT_UPDATE');
    if (error.name === 'VersionError' || error.code === 112) fail(409, 'Cart was updated concurrently. Retry the request.', 'CART_CONCURRENT_UPDATE');
    throw error;
  } finally { await session.endSession(); }
  return getCart(userId);
}

async function addItems(userId, items) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session) || new Cart({ user: userId });
      for (const { productId, variantId, quantity } of items) {
        const existing = cart.items.find((item) => String(item.product) === productId && String(item.variantId) === variantId);
        const nextQuantity = (existing?.quantity || 0) + quantity;
        if (nextQuantity > 99) fail(400, 'A variant quantity cannot exceed 99.', 'CART_QUANTITY_LIMIT');
        if (!existing && cart.items.length >= 100) fail(400, 'Cart item limit has been reached.', 'CART_ITEM_LIMIT');
        const { product } = await purchasableVariant(productId, variantId, nextQuantity, session);
        await enforceCartCurrency(cart, product, productId, session);
        if (existing) existing.quantity = nextQuantity;
        else cart.items.push({ product: productId, variantId, quantity });
      }
      await cart.save({ session });
    });
  } catch (error) {
    if (error.code === 11000 || error.name === 'VersionError' || error.code === 112) {
      fail(409, 'Cart was updated concurrently. Retry the request.', 'CART_CONCURRENT_UPDATE');
    }
    throw error;
  } finally { await session.endSession(); }
  return getCart(userId);
}

async function updateItem(userId, productId, variantId, quantity) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart) fail(404, 'Cart item not found.', 'CART_ITEM_NOT_FOUND');
      const item = cart.items.find((entry) => String(entry.product) === productId && String(entry.variantId) === variantId);
      if (!item) fail(404, 'Cart item not found.', 'CART_ITEM_NOT_FOUND');
      const { product } = await purchasableVariant(productId, variantId, quantity, session);
      await enforceCartCurrency(cart, product, productId, session);
      item.quantity = quantity;
      await cart.save({ session });
    });
  } catch (error) {
    if (error.name === 'VersionError' || error.code === 112) fail(409, 'Cart was updated concurrently. Retry the request.', 'CART_CONCURRENT_UPDATE');
    throw error;
  } finally { await session.endSession(); }
  return getCart(userId);
}

async function removeItem(userId, productId, variantId) {
  await Cart.updateOne({ user: userId }, { $pull: { items: { product: productId, variantId } } });
  return getCart(userId);
}

async function clearCart(userId) {
  await Cart.updateOne({ user: userId }, { $set: { items: [], couponCode: '' } }, { upsert: true, setDefaultsOnInsert: true });
  return getCart(userId);
}

module.exports = { getCart, getItemCount, addItem, addItems, updateItem, removeItem, clearCart };
