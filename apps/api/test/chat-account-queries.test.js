const test = require('node:test');
const assert = require('node:assert/strict');
const { Cart, Wishlist, Order } = require('../src/database/models');
const cartService = require('../src/modules/cart/cart.service');
const wishlistService = require('../src/modules/wishlist/wishlist.service');
const orderService = require('../src/modules/orders/order.service');

test('chat cart count reads only quantities from the authenticated customer cart', async () => {
  const originalFindOne = Cart.findOne;
  const calls = [];
  Cart.findOne = (filter) => {
    calls.push({ filter });
    return {
      select(fields) {
        calls[0].fields = fields;
        return this;
      },
      async lean() { return { items: [{ quantity: 2 }, { quantity: 3 }] }; },
    };
  };

  try {
    assert.equal(await cartService.getItemCount('session-user-id'), 5);
    assert.deepEqual(calls, [{ filter: { user: 'session-user-id' }, fields: 'items.quantity' }]);
  } finally {
    Cart.findOne = originalFindOne;
  }
});

test('chat wishlist count uses only a customer-scoped count query', async () => {
  const originalCountDocuments = Wishlist.countDocuments;
  let filter;
  Wishlist.countDocuments = (query) => {
    filter = query;
    return Promise.resolve(6);
  };

  try {
    assert.equal(await wishlistService.countWishlistItems('session-user-id'), 6);
    assert.deepEqual(filter, { user: 'session-user-id' });
  } finally {
    Wishlist.countDocuments = originalCountDocuments;
  }
});

test('chat order count uses a customer-scoped count query without loading orders', async () => {
  const originalCountDocuments = Order.countDocuments;
  const originalFind = Order.find;
  let filter;
  Order.countDocuments = (query) => {
    filter = query;
    return Promise.resolve(7);
  };
  Order.find = () => { throw new Error('count-only questions must not load order documents'); };

  try {
    assert.equal(await orderService.countCustomerOrders('session-user-id'), 7);
    assert.deepEqual(filter, { user: 'session-user-id' });
  } finally {
    Order.countDocuments = originalCountDocuments;
    Order.find = originalFind;
  }
});

test('chat tracking query scopes by customer and selects only order-card fields', async () => {
  const originalFind = Order.find;
  const calls = {};
  Order.find = (filter) => {
    calls.filter = filter;
    return {
      select(fields) {
        calls.fields = fields;
        return this;
      },
      sort(sort) {
        calls.sort = sort;
        return this;
      },
      limit(limit) {
        calls.limit = limit;
        return this;
      },
      async lean() { return [{ orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED', items: [] }]; },
    };
  };

  try {
    const orders = await orderService.listCustomerChatOrders('session-user-id', {
      limit: 50,
      orderNumber: 'TF-ABC123-12AB34CD',
    });
    assert.equal(orders[0].orderNumber, 'TF-ABC123-12AB34CD');
    assert.equal(calls.filter.user, 'session-user-id');
    assert.ok(calls.filter.orderNumber instanceof RegExp);
    assert.equal(calls.limit, 5);
    for (const field of ['orderNumber', 'status', 'createdAt', 'items.productName', 'items.fulfillmentStatus', 'items.trackingNumber']) {
      assert.match(calls.fields, new RegExp(field.replace('.', '\\.')));
    }
    assert.doesNotMatch(calls.fields, /-items\.(_id)/, 'MongoDB rejects nested exclusions in an inclusion projection');
    assert.doesNotMatch(calls.fields, /payment|shipping|userId|sellerId|price|address/i);
  } finally {
    Order.find = originalFind;
  }
});
