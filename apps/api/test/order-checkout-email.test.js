const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const modelsPath = require.resolve('../src/database/models');
const notificationServicePath = require.resolve('../src/modules/notifications/notification.service');
const mailerPath = require.resolve('../src/modules/identity/auth.mailer');
const loggerPath = require.resolve('../src/utils/logger');
const cartServicePath = require.resolve('../src/modules/cart/cart.service');
const razorpayPath = require.resolve('../src/modules/orders/razorpay.adapter');

let transaction;
let confirmationEmails;
let createdNotifications;
let notificationFailure;
let emailFailure;
let loggedErrors;

const mockModule = (id, exports) => {
  require.cache[id] = { id, filename: id, loaded: true, exports };
};

const address = {
  toObject() {
    return { recipientName: 'Customer', phone: '1234567890', line1: '1 Market Street', city: 'Pune', state: 'MH', postalCode: '411001', countryCode: 'IN' };
  },
};
const user = {
  _id: 'customer-1',
  email: 'registered@test.invalid',
  addresses: { id: (id) => id === 'address-1' ? address : null },
};
const cart = {
  user: 'customer-1',
  items: [{ product: 'product-1', variantId: 'variant-1', quantity: 2 }],
  couponCode: '',
  async save() {},
};
const variant = {
  _id: 'variant-1',
  sku: 'SHIRT-01',
  size: 'M',
  color: 'Olive',
  priceMinorUnits: 2500,
  discountPriceMinorUnits: null,
  isActive: true,
  stock: 5,
};
const product = {
  _id: 'product-1',
  seller: 'seller-1',
  currency: 'INR',
  approvalStatus: 'approved',
  isPublished: true,
  status: 'active',
  name: 'Linen shirt',
  images: [{ position: 0, url: 'https://test.invalid/shirt.jpg' }],
  variants: { id: (id) => id === 'variant-1' ? variant : null },
  async save() {},
};

function query(value) {
  return { select() { return this; }, async session() { return value; } };
}

function FakeOrder(values) {
  Object.assign(this, values);
  this._id = 'order-1';
  this.createdAt = new Date('2026-01-01T00:00:00Z');
  this.updatedAt = this.createdAt;
}
FakeOrder.prototype.save = async function save() {};

mockModule(modelsPath, {
  User: {
    findOne() { return query(user); },
    findById() {
      return { select() { return this; }, async lean() { return { email: user.email }; } };
    },
  },
  Cart: { findOne() { return query(cart); } },
  Product: { find() { return query([product]); } },
  SellerProfile: { find() { return query([{ _id: 'seller-1', user: 'seller-user-1' }]); } },
  Coupon: { async updateOne() { return { modifiedCount: 1 }; } },
  Order: FakeOrder,
});
mockModule(notificationServicePath, {
  async createUserNotification(userId, notification) {
    if (notificationFailure) throw new Error('transaction notification failed');
    createdNotifications.push({ userId, ...notification });
  },
});
mockModule(mailerPath, {
  async sendOrderConfirmationEmail(input) {
    assert.equal(transaction.committed, true, 'confirmation email must be sent only after transaction commit');
    confirmationEmails.push(input);
    if (emailFailure) throw new Error('test email delivery failure');
  },
  async sendOrderStatusEmail() {},
});
mockModule(loggerPath, { logger: { warn() {}, error(entry) { loggedErrors.push(entry); } } });
mockModule(cartServicePath, {});
mockModule(razorpayPath, {});

mongoose.startSession = async () => {
  transaction = {
    committed: false,
    rolledBack: false,
    async withTransaction(callback) {
      try {
        const result = await callback();
        this.committed = true;
        return result;
      } catch (error) {
        this.rolledBack = true;
        throw error;
      }
    },
    async endSession() {},
  };
  return transaction;
};

const { checkout } = require('../src/modules/orders/order.service');

function reset() {
  confirmationEmails = [];
  createdNotifications = [];
  notificationFailure = false;
  emailFailure = false;
  loggedErrors = [];
  cart.items = [{ product: 'product-1', variantId: 'variant-1', quantity: 2 }];
  variant.stock = 5;
}

test('sends confirmation to the registered address after successful checkout commit', async () => {
  reset();
  const result = await checkout('customer-1', { addressId: 'address-1', paymentMethod: 'COD' });

  assert.equal(transaction.committed, true);
  assert.equal(confirmationEmails.length, 1);
  assert.equal(confirmationEmails[0].to, 'registered@test.invalid');
  assert.equal(confirmationEmails[0].order.orderNumber, result.order.orderNumber);
  assert.equal(confirmationEmails[0].order.items[0].productName, 'Linen shirt');
  assert.ok(createdNotifications.some((notification) => notification.userId === 'seller-user-1'
    && notification.type === 'new_order_received'
    && notification.data.orderId === 'order-1'));
});

test('does not send confirmation for a rolled-back checkout transaction', async () => {
  reset();
  notificationFailure = true;

  await assert.rejects(checkout('customer-1', { addressId: 'address-1', paymentMethod: 'COD' }), /transaction notification failed/);
  assert.equal(transaction.rolledBack, true);
  assert.equal(confirmationEmails.length, 0);
});

test('email delivery failure does not fail a committed checkout', async () => {
  reset();
  emailFailure = true;

  const result = await checkout('customer-1', { addressId: 'address-1', paymentMethod: 'COD' });

  assert.equal(transaction.committed, true);
  assert.equal(result.order.orderNumber, confirmationEmails[0].order.orderNumber);
  assert.equal(loggedErrors.length, 1);
});
