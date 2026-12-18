const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const modelsPath = require.resolve('../src/database/models');
const notificationServicePath = require.resolve('../src/modules/notifications/notification.service');
const mailerPath = require.resolve('../src/modules/identity/auth.mailer');
const loggerPath = require.resolve('../src/utils/logger');
const cartServicePath = require.resolve('../src/modules/cart/cart.service');
const razorpayPath = require.resolve('../src/modules/orders/razorpay.adapter');

let order;
let session;
let sentStatusEmails;
let loggedErrors;
let failStatusEmail;

const mockModule = (id, exports) => {
  require.cache[id] = { id, filename: id, loaded: true, exports };
};

function createOrder() {
  const items = [{
    _id: 'item-1',
    product: 'product-1',
    variantId: 'variant-1',
    seller: 'seller-1',
    productName: 'Linen shirt',
    sku: 'LINEN-01',
    size: 'M',
    color: 'Olive',
    imageUrl: '',
    regularUnitPriceMinorUnits: 5000,
    unitPriceMinorUnits: 4500,
    discountPerUnitMinorUnits: 500,
    quantity: 1,
    lineTotalMinorUnits: 4500,
    fulfillmentStatus: 'PENDING',
    trackingNumber: '',
  }];
  items.id = (id) => items.find((item) => item._id === id);
  return {
    _id: 'order-1',
    user: 'customer-1',
    orderNumber: 'TF-ORDER-1',
    status: 'PENDING',
    paymentStatus: 'paid',
    paymentMethod: 'COD',
    items,
    shippingAddress: {},
    currency: 'INR',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    async save() {},
    toObject() {
      return JSON.parse(JSON.stringify({
        ...this,
        items: this.items.map(({ _id, ...item }) => ({ _id, ...item })),
      }));
    },
  };
}

mockModule(modelsPath, {
  User: {
    findById() {
      return { select() { return this; }, async lean() { return { email: 'customer@test.invalid' }; } };
    },
  },
  Order: {
    findOne() {
      return { async session() { return order; } };
    },
  },
});
mockModule(notificationServicePath, { async createUserNotification() {} });
mockModule(mailerPath, {
  async sendOrderConfirmationEmail() {},
  async sendOrderStatusEmail(input) {
    assert.equal(session.committed, true, 'status email must be sent only after transaction commit');
    sentStatusEmails.push(input);
    if (failStatusEmail) throw new Error('test email delivery failure');
  },
});
mockModule(loggerPath, { logger: { warn() {}, error(entry) { loggedErrors.push(entry); } } });
mockModule(cartServicePath, {});
mockModule(razorpayPath, {});

mongoose.startSession = async () => {
  session = {
    committed: false,
    async withTransaction(callback) {
      const result = await callback();
      this.committed = true;
      return result;
    },
    async endSession() {},
  };
  return session;
};

const { updateSellerFulfillment } = require('../src/modules/orders/order.service');

test('sends one customer email per committed status transition and tolerates delivery failures', async () => {
  order = createOrder();
  sentStatusEmails = [];
  loggedErrors = [];
  failStatusEmail = false;

  await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'CONFIRMED' });
  assert.equal(sentStatusEmails.length, 1);
  assert.equal(sentStatusEmails[0].to, 'customer@test.invalid');
  assert.equal(sentStatusEmails[0].order.items[0].fulfillmentStatus, 'CONFIRMED');

  await assert.rejects(
    updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'CONFIRMED' }),
    { code: 'INVALID_FULFILLMENT_TRANSITION' },
  );
  assert.equal(sentStatusEmails.length, 1, 'repeating a status must not send another email');

  failStatusEmail = true;
  const result = await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'PROCESSING' });
  assert.equal(result.items[0].fulfillmentStatus, 'PROCESSING');
  assert.equal(order.status, 'PROCESSING');
  assert.equal(sentStatusEmails.length, 2);
  assert.equal(loggedErrors.length, 1);
  failStatusEmail = false;

  await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'PACKED' });
  await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'SHIPPED', trackingNumber: 'TRACK-123' });
  assert.equal(sentStatusEmails.at(-1).order.items[0].trackingNumber, 'TRACK-123');
  const emailCountAfterShipment = sentStatusEmails.length;

  await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'SHIPPED', trackingNumber: 'TRACK-456' });
  assert.equal(sentStatusEmails.length, emailCountAfterShipment + 1, 'a new tracking number should be emailed');
  assert.equal(sentStatusEmails.at(-1).order.items[0].trackingNumber, 'TRACK-456');

  await updateSellerFulfillment('seller-1', 'order-1', 'item-1', { status: 'SHIPPED', trackingNumber: 'TRACK-456' });
  assert.equal(sentStatusEmails.length, emailCountAfterShipment + 1, 'repeating the same status and tracking must not duplicate emails');
});
