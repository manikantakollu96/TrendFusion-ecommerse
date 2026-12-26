const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { User, Cart, Product, SellerProfile, Coupon, Order } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');
const razorpay = require('./razorpay.adapter');
const { createUserNotification } = require('../notifications/notification.service');
const { sendOrderConfirmationEmail, sendOrderStatusEmail } = require('../identity/auth.mailer');
const { logger } = require('../../utils/logger');
const cartService = require('../cart/cart.service');

const STATUS_RANK = {
  PENDING: 0, CONFIRMED: 1, PROCESSING: 2, PACKED: 3, SHIPPED: 4, OUT_FOR_DELIVERY: 5, DELIVERED: 6,
};
function orderNumberPrefix(value) { return new RegExp(`^${value.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`); }

function fail(status, message, code, errors = []) { throw new ApiError(status, message, errors, code); }
function pagination(items, total, page, limit) { return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }; }

async function sendCustomerOrderEmail(userId, order, notification, itemId) {
  try {
    const customer = await User.findById(userId).select('email').lean();
    if (!customer?.email) {
      logger.warn({ orderId: String(order._id), notification }, 'Customer order email skipped: registered email is unavailable.');
      return;
    }
    if (notification === 'confirmation') {
      await sendOrderConfirmationEmail({ to: customer.email, order });
    } else {
      await sendOrderStatusEmail({ to: customer.email, order, itemId });
    }
  } catch (error) {
    logger.error({
      orderId: String(order._id),
      notification,
      errorCode: error?.code || 'EMAIL_DELIVERY_FAILED',
    }, 'Customer order email delivery failed.');
  }
}

function orderDto(order, { sellerProfileId } = {}) {
  const items = sellerProfileId
    ? order.items.filter((item) => String(item.seller) === String(sellerProfileId))
    : order.items;
  const dto = {
    id: String(order._id), orderNumber: order.orderNumber, status: order.status,
    paymentStatus: order.paymentStatus, paymentMethod: order.paymentMethod,
    items: items.map((item) => ({
      id: String(item._id), productId: String(item.product), variantId: String(item.variantId), sellerId: String(item.seller),
      productName: item.productName, sku: item.sku, size: item.size, color: item.color, imageUrl: item.imageUrl,
      regularUnitPriceMinorUnits: item.regularUnitPriceMinorUnits, unitPriceMinorUnits: item.unitPriceMinorUnits,
      discountPerUnitMinorUnits: item.discountPerUnitMinorUnits, quantity: item.quantity,
      lineTotalMinorUnits: item.lineTotalMinorUnits, fulfillmentStatus: item.fulfillmentStatus, trackingNumber: item.trackingNumber,
    })),
    shippingAddress: order.shippingAddress,
    currency: order.currency, createdAt: order.createdAt, updatedAt: order.updatedAt,
  };
  if (!sellerProfileId) {
    Object.assign(dto, {
      userId: String(order.user),
      paymentProvider: order.paymentProvider,
      paymentOrderId: order.paymentOrderId || '',
      paymentId: order.paymentId || '',
      subtotalMinorUnits: order.subtotalMinorUnits,
      discountTotalMinorUnits: order.discountTotalMinorUnits,
      shippingTotalMinorUnits: order.shippingTotalMinorUnits,
      itemDiscountTotalMinorUnits: order.itemDiscountTotalMinorUnits ?? 0,
      couponDiscountMinorUnits: order.couponDiscountMinorUnits ?? 0,
      taxTotalMinorUnits: order.taxTotalMinorUnits,
      grandTotalMinorUnits: order.grandTotalMinorUnits,
      couponCode: order.couponCode,
      paidAt: order.paidAt,
      cancelledAt: order.cancelledAt,
    });
  }
  return dto;
}

function resolveCouponDiscount(coupon, subtotalMinorUnits, currency, now = new Date()) {
  if (!coupon || !coupon.isActive || coupon.startsAt > now || coupon.expiresAt <= now) fail(400, 'Coupon is invalid or expired.', 'COUPON_UNAVAILABLE');
  if (coupon.currency !== currency) fail(400, 'Coupon currency does not match the cart.', 'COUPON_CURRENCY_MISMATCH');
  if (subtotalMinorUnits < coupon.minimumOrderMinorUnits) fail(400, 'Cart total does not meet the coupon minimum.', 'COUPON_MINIMUM_NOT_MET');
  if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) fail(409, 'Coupon usage limit has been reached.', 'COUPON_USAGE_LIMIT_REACHED');
  let discount = coupon.discountType === 'percent'
    ? Math.floor((subtotalMinorUnits * coupon.discountValue) / 10000)
    : coupon.discountValue;
  if (coupon.maximumDiscountMinorUnits != null) discount = Math.min(discount, coupon.maximumDiscountMinorUnits);
  return Math.min(discount, subtotalMinorUnits);
}

async function listAvailableCoupons(requestedCode) {
  const now = new Date();
  const normalizedCode = typeof requestedCode === 'string' ? requestedCode.trim().toUpperCase() : '';
  const coupons = await Coupon.find({
    ...(normalizedCode ? { code: normalizedCode } : {}),
    isActive: true,
    startsAt: { $lte: now },
    expiresAt: { $gt: now },
    $or: [
      { usageLimit: null },
      { $expr: { $lt: ['$usageCount', '$usageLimit'] } },
    ],
  }).select('code description currency discountType discountValue minimumOrderMinorUnits maximumDiscountMinorUnits expiresAt').sort({ expiresAt: 1, code: 1 }).lean();
  return {
    items: coupons.map((coupon) => ({
      id: String(coupon._id),
      code: coupon.code,
      description: coupon.description,
      currency: coupon.currency,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minimumOrderMinorUnits: coupon.minimumOrderMinorUnits,
      maximumDiscountMinorUnits: coupon.maximumDiscountMinorUnits,
      expiresAt: coupon.expiresAt,
    })),
  };
}

async function buildCheckoutSnapshot(userId, addressId, couponCode, session) {
  const user = await User.findOne({ _id: userId, status: 'active', role: 'USER' }).session(session);
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!user) fail(403, 'An active customer account is required to checkout.', 'CUSTOMER_ACCOUNT_REQUIRED');
  const address = user.addresses.id(addressId);
  if (!address) fail(400, 'Choose a saved address belonging to your account.', 'ADDRESS_NOT_FOUND');
  if (!cart || cart.items.length === 0) fail(400, 'Your cart is empty.', 'CART_EMPTY');

  const productIds = [...new Set(cart.items.map((item) => String(item.product)))];
  const products = await Product.find({ _id: { $in: productIds }, deletedAt: null }).session(session);
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  const sellerIds = [...new Set(products.map((product) => String(product.seller)))];
  const sellers = await SellerProfile.find({ _id: { $in: sellerIds }, approvalStatus: 'approved' }).select('_id user').session(session);
  const approvedSellers = new Set(sellers.map((seller) => String(seller._id)));
  const items = [];
  let currency;
  let regularSubtotalMinorUnits = 0;
  let saleSubtotalMinorUnits = 0;

  for (const cartItem of cart.items) {
    const product = productMap.get(String(cartItem.product));
    if (!product || product.approvalStatus !== 'approved' || !product.isPublished || product.status !== 'active') {
      fail(409, 'A cart product is no longer available.', 'CART_PRODUCT_UNAVAILABLE');
    }
    if (!approvedSellers.has(String(product.seller))) fail(409, 'A seller in your cart is not currently approved.', 'CART_SELLER_UNAVAILABLE');
    const variant = product.variants.id(cartItem.variantId);
    if (!variant || !variant.isActive || variant.stock < cartItem.quantity) {
      fail(409, 'A cart variant does not have enough stock.', 'INSUFFICIENT_STOCK', [{ productId: String(product._id), variantId: String(cartItem.variantId) }]);
    }
    if (currency && currency !== product.currency) fail(400, 'A single order cannot contain multiple currencies.', 'MIXED_CURRENCY_CART');
    currency = product.currency;
    const regularUnit = variant.priceMinorUnits;
    const payableUnit = variant.discountPriceMinorUnits ?? regularUnit;
    const lineTotal = payableUnit * cartItem.quantity;
    regularSubtotalMinorUnits += regularUnit * cartItem.quantity;
    saleSubtotalMinorUnits += lineTotal;
    const image = [...product.images].sort((a, b) => a.position - b.position)[0];
    items.push({
      seller: product.seller, product: product._id, variantId: variant._id,
      productName: product.name, sku: variant.sku, size: variant.size, color: variant.color,
      imageUrl: image?.url || '', regularUnitPriceMinorUnits: regularUnit,
      unitPriceMinorUnits: payableUnit, discountPerUnitMinorUnits: regularUnit - payableUnit,
      quantity: cartItem.quantity, lineTotalMinorUnits: lineTotal, fulfillmentStatus: 'PENDING',
    });
  }

  const code = (couponCode || cart.couponCode || '').trim().toUpperCase();
  const coupon = code ? await Coupon.findOne({ code }).session(session) : null;
  if (code && !coupon) fail(400, 'Coupon code was not found.', 'COUPON_NOT_FOUND');
  const couponDiscount = coupon ? resolveCouponDiscount(coupon, saleSubtotalMinorUnits, currency) : 0;
  const itemDiscount = regularSubtotalMinorUnits - saleSubtotalMinorUnits;
  const discountTotalMinorUnits = itemDiscount + couponDiscount;
  return {
    user, cart, address: address.toObject(), items, coupon, couponCode: coupon?.code || '', currency,
    products: productMap, sellerUserIds: [...new Set(sellers.filter((seller) => seller.user).map((seller) => String(seller.user)))],
    subtotalMinorUnits: regularSubtotalMinorUnits, discountTotalMinorUnits,
    saleSubtotalMinorUnits, grandTotalMinorUnits: Math.max(0, saleSubtotalMinorUnits - couponDiscount),
  };
}

async function quoteCheckout(userId, couponCode) {
  const session = await mongoose.startSession();
  try {
    let snapshot;
    await session.withTransaction(async () => {
      const user = await User.findOne({ _id: userId, role: 'USER', status: 'active' }).session(session);
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!user || !cart || cart.items.length === 0) fail(400, 'An active customer account and non-empty cart are required.', 'CHECKOUT_UNAVAILABLE');
      const preferredAddress = user.addresses.find((entry) => entry.isDefault) || user.addresses[0];
      if (!preferredAddress) fail(400, 'Add a delivery address before checkout.', 'ADDRESS_REQUIRED');
      snapshot = await buildCheckoutSnapshot(userId, preferredAddress._id, couponCode, session);
    });
    return {
      currency: snapshot.currency, items: snapshot.items.map((item) => ({ productName: item.productName, sku: item.sku, size: item.size, color: item.color, quantity: item.quantity, unitPriceMinorUnits: item.unitPriceMinorUnits, lineTotalMinorUnits: item.lineTotalMinorUnits })),
      subtotalMinorUnits: snapshot.subtotalMinorUnits, discountTotalMinorUnits: snapshot.discountTotalMinorUnits,
      shippingTotalMinorUnits: 0, taxTotalMinorUnits: 0, grandTotalMinorUnits: snapshot.grandTotalMinorUnits,
      couponCode: snapshot.couponCode,
    };
  } finally { await session.endSession(); }
}

async function reduceInventory(snapshot, session) {
  const products = snapshot.products;
  for (const item of snapshot.items) {
    const product = products.get(String(item.product));
    const variant = product?.variants.id(item.variantId);
    if (!variant || !variant.isActive || variant.stock < item.quantity) fail(409, 'Stock changed during checkout. Please retry.', 'INSUFFICIENT_STOCK');
    variant.stock -= item.quantity;
  }
  for (const product of products.values()) await product.save({ session });
}

async function reserveCoupon(coupon, session) {
  if (!coupon) return;
  const filter = { _id: coupon._id, isActive: true, startsAt: { $lte: new Date() }, expiresAt: { $gt: new Date() } };
  if (coupon.usageLimit != null) filter.usageCount = { $lt: coupon.usageLimit };
  const result = await Coupon.updateOne(filter, { $inc: { usageCount: 1 } }, { session });
  if (result.modifiedCount !== 1) fail(409, 'Coupon is no longer available.', 'COUPON_USAGE_LIMIT_REACHED');
}

async function checkout(userId, input) {
  const orderNumber = `TF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const session = await mongoose.startSession();
  let createdOrder;
  let providerOrder;
  try {
    let checkoutQuote;
    if (input.paymentMethod === 'RAZORPAY') {
      checkoutQuote = await quoteCheckout(userId, input.couponCode);
      if (checkoutQuote.grandTotalMinorUnits > 0) {
        providerOrder = await razorpay.createOrder({ amountMinorUnits: checkoutQuote.grandTotalMinorUnits, currency: checkoutQuote.currency, receipt: orderNumber });
      }
    }
    await session.withTransaction(async () => {
      const snapshot = await buildCheckoutSnapshot(userId, input.addressId, input.couponCode, session);
      if (providerOrder && (providerOrder.amount !== snapshot.grandTotalMinorUnits || providerOrder.currency !== snapshot.currency)) {
        fail(409, 'Cart pricing changed while starting payment. Refresh checkout and retry.', 'CHECKOUT_TOTAL_CHANGED');
      }
      await reserveCoupon(snapshot.coupon, session);
      await reduceInventory(snapshot, session);

      const zeroTotalRazorpay = input.paymentMethod === 'RAZORPAY' && snapshot.grandTotalMinorUnits === 0;
      const order = new Order({
        orderNumber, user: userId, items: snapshot.items, shippingAddress: snapshot.address,
        currency: snapshot.currency, subtotalMinorUnits: snapshot.subtotalMinorUnits,
        discountTotalMinorUnits: snapshot.discountTotalMinorUnits, shippingTotalMinorUnits: 0,
        itemDiscountTotalMinorUnits: snapshot.subtotalMinorUnits - snapshot.saleSubtotalMinorUnits,
        couponDiscountMinorUnits: snapshot.discountTotalMinorUnits - (snapshot.subtotalMinorUnits - snapshot.saleSubtotalMinorUnits),
        taxTotalMinorUnits: 0, grandTotalMinorUnits: snapshot.grandTotalMinorUnits,
        couponCode: snapshot.couponCode, status: 'PENDING', paymentStatus: zeroTotalRazorpay ? 'paid' : 'pending', paymentMethod: input.paymentMethod,
        paymentProvider: input.paymentMethod === 'RAZORPAY' ? 'razorpay' : 'cod',
        paymentOrderId: providerOrder?.id || '', paymentReference: providerOrder?.id || '',
        paidAt: zeroTotalRazorpay ? new Date() : null,
      });
      await order.save({ session });
      await createUserNotification(userId, {
        type: 'order_placed', title: 'Order placed', message: `Your order ${order.orderNumber} has been placed.`,
        link: `/orders/${order._id}`, data: { orderId: String(order._id), orderNumber: order.orderNumber },
      }, session);
      for (const sellerUserId of snapshot.sellerUserIds) {
        await createUserNotification(sellerUserId, {
          type: 'new_order_received',
          title: 'New order received',
          message: `Order ${order.orderNumber} includes items from your shop.`,
          link: '/seller/orders',
          data: { orderId: String(order._id), orderNumber: order.orderNumber },
        }, session);
      }
      snapshot.cart.items = [];
      snapshot.cart.couponCode = '';
      await snapshot.cart.save({ session });
      createdOrder = order;
    });
    await sendCustomerOrderEmail(userId, createdOrder, 'confirmation');
    return {
      order: orderDto(createdOrder),
      payment: input.paymentMethod === 'RAZORPAY' && providerOrder ? {
        provider: 'razorpay', mode: providerOrder.mode, keyId: require('../../config/env').getEnv().razorpay.keyId,
        orderId: providerOrder.id, amount: providerOrder.amount, currency: providerOrder.currency,
        simulated: providerOrder.simulated,
      } : input.paymentMethod === 'RAZORPAY' ? { provider: 'razorpay', amount: 0, currency: createdOrder.currency, alreadyPaid: true }
        : { provider: 'cod', collectOnDelivery: true },
    };
  } catch (error) {
    if (error?.code === 11000) fail(409, 'Order could not be created due to a duplicate reference. Retry checkout.', 'ORDER_REFERENCE_CONFLICT');
    throw error;
  } finally { await session.endSession(); }
}

async function listCustomerOrders(userId, query) {
  const filter = { user: userId };
  if (query.status) filter.status = query.status;
  if (query.q) filter.orderNumber = orderNumberPrefix(query.q);
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return pagination(orders.map((order) => orderDto(order)), total, query.page, query.limit);
}

async function countCustomerOrders(userId) {
  return Order.countDocuments({ user: userId });
}

async function listCustomerChatOrders(userId, { limit = 5, orderNumber } = {}) {
  const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 5) : 5;
  const filter = { user: userId };
  if (orderNumber) filter.orderNumber = orderNumberPrefix(orderNumber);
  return Order.find(filter)
    .select('orderNumber status createdAt items.productName items.fulfillmentStatus items.trackingNumber -_id')
    .sort({ createdAt: -1, _id: -1 })
    .limit(safeLimit)
    .lean();
}

async function getCustomerOrder(userId, orderId) {
  const order = await Order.findOne({ _id: orderId, user: userId }).lean();
  if (!order) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
  return orderDto(order);
}

async function reorderCustomerOrder(userId, orderId) {
  const order = await Order.findOne({ _id: orderId, user: userId }).select('items.product items.variantId items.quantity').lean();
  if (!order) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
  const items = await cartService.addItems(userId, order.items.map((item) => ({
    productId: String(item.product),
    variantId: String(item.variantId),
    quantity: item.quantity,
  })));
  return { cart: items, addedItemCount: order.items.length };
}

async function restoreInventory(order, session) {
  const products = await Product.find({ _id: { $in: [...new Set(order.items.map((item) => item.product))] } }).session(session);
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  for (const item of order.items) {
    const product = productMap.get(String(item.product));
    const variant = product?.variants.id(item.variantId);
    if (variant) variant.stock += item.quantity;
  }
  for (const product of products) await product.save({ session });
}

async function releaseCoupon(order, session) {
  if (order.couponCode) await Coupon.updateOne({ code: order.couponCode, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } }, { session });
}

async function cancelCustomerOrder(userId, orderId) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: orderId, user: userId }).session(session);
      if (!order) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
      if (order.status !== 'PENDING') fail(409, 'Only pending orders can be cancelled.', 'ORDER_NOT_CANCELLABLE');
      if (order.items.some((item) => item.fulfillmentStatus !== 'PENDING')) fail(409, 'An order cannot be cancelled after fulfillment has started.', 'FULFILLMENT_ALREADY_STARTED');
      if (order.paymentStatus === 'paid') fail(409, 'A paid Razorpay order requires a refund before cancellation.', 'REFUND_REQUIRED');
      await restoreInventory(order, session);
      await releaseCoupon(order, session);
      const now = new Date(); order.status = 'CANCELLED'; order.paymentStatus = order.paymentStatus === 'pending' ? 'failed' : order.paymentStatus; order.cancelledAt = now;
      order.items.forEach((item) => { item.fulfillmentStatus = 'CANCELLED'; });
      await order.save({ session });
      result = orderDto(order);
    });
    return result;
  } finally { await session.endSession(); }
}

async function confirmRazorpayPayment(userId, orderId, input) {
  if (input.simulationResult) {
    const env = require('../../config/env').getEnv();
    if (env.nodeEnv === 'production') fail(404, 'Not found.', 'NOT_FOUND');
    const simulatedResult = await Order.findOne({ _id: orderId, user: userId, paymentMethod: 'RAZORPAY' });
    if (!simulatedResult || !simulatedResult.paymentOrderId.startsWith('test_order_')) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
    if (simulatedResult.paymentStatus === 'paid') return orderDto(simulatedResult);
    if (simulatedResult.status !== 'PENDING' || !['pending', 'failed'].includes(simulatedResult.paymentStatus)) fail(409, 'Order is no longer awaiting payment.', 'ORDER_PAYMENT_CLOSED');
    simulatedResult.paymentStatus = input.simulationResult === 'success' ? 'paid' : 'failed';
    simulatedResult.paymentId = input.simulationResult === 'success' ? `test_payment_${simulatedResult.paymentOrderId.slice(-16)}` : '';
    simulatedResult.paymentReference = simulatedResult.paymentId || simulatedResult.paymentOrderId;
    simulatedResult.paidAt = input.simulationResult === 'success' ? new Date() : null;
    await simulatedResult.save();
    return orderDto(simulatedResult);
  }
  razorpay.verifyPaymentSignature({ orderId: input.razorpayOrderId, paymentId: input.razorpayPaymentId, signature: input.razorpaySignature });
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: orderId, user: userId }).session(session);
      if (!order) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
      if (order.paymentMethod !== 'RAZORPAY' || order.paymentOrderId !== input.razorpayOrderId) fail(400, 'Payment does not match this order.', 'PAYMENT_ORDER_MISMATCH');
      if (order.paymentStatus === 'paid') { result = orderDto(order); return; }
      if (order.status !== 'PENDING' || !['pending', 'failed'].includes(order.paymentStatus)) fail(409, 'Order is no longer awaiting payment.', 'ORDER_PAYMENT_CLOSED');
      order.paymentStatus = 'paid'; order.paymentId = input.razorpayPaymentId; order.paymentReference = input.razorpayPaymentId; order.paidAt = new Date();
      await order.save({ session });
      result = orderDto(order);
    });
    return result;
  } finally { await session.endSession(); }
}

function aggregateOrderStatus(items) {
  const lowestRank = Math.min(...items.map((item) => STATUS_RANK[item.fulfillmentStatus] ?? STATUS_RANK.PENDING));
  return Object.keys(STATUS_RANK).find((status) => STATUS_RANK[status] === lowestRank) || 'PENDING';
}

async function listSellerOrders(sellerProfileId, query) {
  const filter = { 'items.seller': sellerProfileId, status: { $ne: 'CANCELLED' }, $or: [{ paymentMethod: 'COD' }, { paymentStatus: 'paid' }] };
  if (query.status) filter.items = { $elemMatch: { seller: sellerProfileId, fulfillmentStatus: query.status } };
  if (query.q) filter.orderNumber = orderNumberPrefix(query.q);
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return pagination(orders.map((order) => orderDto(order, { sellerProfileId })), total, query.page, query.limit);
}

async function updateSellerFulfillment(sellerProfileId, orderId, itemId, { status, trackingNumber }) {
  const session = await mongoose.startSession();
  let result;
  let committedOrder;
  let changedItemId;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: orderId, items: { $elemMatch: { _id: itemId, seller: sellerProfileId } } }).session(session);
      if (!order) fail(404, 'Seller order item not found.', 'ORDER_ITEM_NOT_FOUND');
      if (order.status === 'CANCELLED') fail(409, 'Cancelled orders cannot be fulfilled.', 'ORDER_CANCELLED');
      const previousOrderStatus = order.status;
      const item = order.items.id(itemId);
      const previousItemStatus = item.fulfillmentStatus;
      const previousTrackingNumber = item.trackingNumber;
      if (order.paymentMethod === 'RAZORPAY' && order.paymentStatus !== 'paid') fail(409, 'Online payment must be confirmed before fulfillment.', 'ORDER_NOT_PAID');
      const currentRank = STATUS_RANK[item.fulfillmentStatus];
      const nextRank = STATUS_RANK[status];
      const sameStateTrackingUpdate = status === item.fulfillmentStatus && trackingNumber !== undefined && status === 'SHIPPED';
      if (!sameStateTrackingUpdate && (nextRank === undefined || nextRank !== currentRank + 1)) fail(409, 'Fulfillment status must advance one step at a time.', 'INVALID_FULFILLMENT_TRANSITION');
      item.fulfillmentStatus = status;
      if (trackingNumber !== undefined) {
        if (status !== 'SHIPPED') fail(400, 'Tracking number can only be set when an item is shipped.', 'TRACKING_NUMBER_REQUIRES_SHIPPED');
        item.trackingNumber = trackingNumber;
      }
      order.status = aggregateOrderStatus(order.items);
      if (status === 'DELIVERED' && order.paymentMethod === 'COD' && order.items.every((entry) => entry.fulfillmentStatus === 'DELIVERED')) {
        order.paymentStatus = 'paid'; order.paidAt = new Date();
      }
      await order.save({ session });
      if (order.status !== previousOrderStatus) {
        const event = {
          CONFIRMED: ['order_confirmed', 'Order confirmed'],
          PROCESSING: ['order_processing', 'Order processing'],
          PACKED: ['order_packed', 'Order packed'],
          SHIPPED: ['order_shipped', 'Order shipped'],
          OUT_FOR_DELIVERY: ['order_out_for_delivery', 'Order out for delivery'],
          DELIVERED: ['order_delivered', 'Order delivered'],
        }[order.status];
        if (event) await createUserNotification(order.user, {
          type: event[0], title: event[1], message: `Your order ${order.orderNumber} is now ${order.status.toLowerCase()}.`,
          link: `/orders/${order._id}`, data: { orderId: String(order._id), orderNumber: order.orderNumber, status: order.status },
        }, session);
      }
      const trackingChanged = status === 'SHIPPED'
        && trackingNumber !== undefined
        && trackingNumber !== previousTrackingNumber
        && Boolean(trackingNumber);
      if (previousItemStatus !== status || trackingChanged) {
        changedItemId = String(item._id);
        committedOrder = order.toObject();
      }
      result = orderDto(order, { sellerProfileId });
    });
    if (changedItemId && committedOrder) {
      await sendCustomerOrderEmail(committedOrder.user, committedOrder, 'status', changedItemId);
    }
    return result;
  } catch (error) {
    if (error.name === 'VersionError' || error.code === 112) fail(409, 'Order changed while updating fulfillment. Refresh and retry.', 'ORDER_CONCURRENT_UPDATE');
    throw error;
  } finally { await session.endSession(); }
}

async function listAdminOrders(query) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.q) filter.orderNumber = orderNumberPrefix(query.q);
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return pagination(orders.map((order) => orderDto(order)), total, query.page, query.limit);
}

async function getAdminOrder(orderId) {
  const order = await Order.findById(orderId).lean();
  if (!order) fail(404, 'Order not found.', 'ORDER_NOT_FOUND');
  return orderDto(order);
}

module.exports = {
  listAvailableCoupons, quoteCheckout, checkout, listCustomerOrders, countCustomerOrders, listCustomerChatOrders, getCustomerOrder, reorderCustomerOrder, cancelCustomerOrder,
  confirmRazorpayPayment, listSellerOrders, updateSellerFulfillment, listAdminOrders, getAdminOrder,
};
