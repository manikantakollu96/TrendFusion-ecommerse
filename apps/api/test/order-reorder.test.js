const test = require('node:test');
const assert = require('node:assert/strict');

const modelsPath = require.resolve('../src/database/models');
const cartServicePath = require.resolve('../src/modules/cart/cart.service');
let storedOrder;
let lookupFilter;
let addedItems;
let sellerOrders;

const modelsModule = {
  id: modelsPath,
  filename: modelsPath,
  loaded: true,
  exports: {
    Order: {
      findOne(filter) {
        lookupFilter = filter;
        return {
          select() { return this; },
          async lean() { return storedOrder; },
        };
      },
      find() {
        return {
          sort() { return this; },
          skip() { return this; },
          limit() { return this; },
          async lean() { return sellerOrders; },
        };
      },
      async countDocuments() { return sellerOrders.length; },
    },
  },
};

const cartServiceModule = {
  id: cartServicePath,
  filename: cartServicePath,
  loaded: true,
  exports: {
    async addItems(userId, items) {
      addedItems = { userId, items };
      return { items: [] };
    },
  },
};

require.cache[modelsPath] = modelsModule;
require.cache[cartServicePath] = cartServiceModule;
const { reorderCustomerOrder } = require('../src/modules/orders/order.service');

test('reorders only an order owned by the customer and preserves purchased quantities', async () => {
  storedOrder = {
    items: [
      { product: 'product-1', variantId: 'variant-1', quantity: 2 },
      { product: 'product-2', variantId: 'variant-2', quantity: 1 },
    ],
  };
  addedItems = undefined;

  const result = await reorderCustomerOrder('customer-1', 'order-1');

  assert.deepEqual(lookupFilter, { _id: 'order-1', user: 'customer-1' });
  assert.deepEqual(addedItems, {
    userId: 'customer-1',
    items: [
      { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
      { productId: 'product-2', variantId: 'variant-2', quantity: 1 },
    ],
  });
  assert.equal(result.addedItemCount, 2);
  assert.deepEqual(result.cart, { items: [] });
});

test('does not modify the cart when the order is not owned by the customer', async () => {
  storedOrder = null;
  addedItems = undefined;

  await assert.rejects(reorderCustomerOrder('customer-1', 'foreign-order'), {
    code: 'ORDER_NOT_FOUND',
  });
  assert.equal(addedItems, undefined);
});

test('seller order responses exclude buyer IDs, payment references, and marketplace totals', async () => {
  sellerOrders = [{
    _id: 'order-2',
    orderNumber: 'TF-2',
    status: 'PENDING',
    user: 'buyer-private-id',
    paymentStatus: 'paid',
    paymentMethod: 'RAZORPAY',
    paymentProvider: 'razorpay',
    paymentOrderId: 'provider-order-private',
    paymentId: 'provider-payment-private',
    shippingAddress: { recipientName: 'Buyer' },
    currency: 'INR',
    subtotalMinorUnits: 9000,
    discountTotalMinorUnits: 100,
    grandTotalMinorUnits: 8900,
    couponCode: 'PRIVATE',
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [
      { _id: 'item-a', seller: 'seller-a', product: 'product-a', variantId: 'variant-a', productName: 'Seller A item', lineTotalMinorUnits: 5000 },
      { _id: 'item-b', seller: 'seller-b', product: 'product-b', variantId: 'variant-b', productName: 'Seller B item', lineTotalMinorUnits: 4000 },
    ],
  }];

  const result = await require('../src/modules/orders/order.service').listSellerOrders(
    'seller-a',
    { page: 1, limit: 10, sort: 'latest' },
  );
  const dto = result.items[0];

  assert.equal(dto.items.length, 1);
  assert.equal(dto.items[0].productName, 'Seller A item');
  for (const key of ['userId', 'paymentProvider', 'paymentOrderId', 'paymentId', 'grandTotalMinorUnits', 'couponCode']) {
    assert.equal(Object.hasOwn(dto, key), false, `${key} should not be exposed`);
  }
});
