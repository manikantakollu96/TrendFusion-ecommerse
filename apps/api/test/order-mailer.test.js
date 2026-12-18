const test = require('node:test');
const assert = require('node:assert/strict');

const nodemailerPath = require.resolve('nodemailer');
const envPath = require.resolve('../src/config/env');
const sentMessages = [];
let transportOptions;

require.cache[nodemailerPath] = {
  id: nodemailerPath,
  filename: nodemailerPath,
  loaded: true,
  exports: {
    createTransport(options) {
      transportOptions = options;
      return { async sendMail(message) { sentMessages.push(message); } };
    },
  },
};
require.cache[envPath] = {
  id: envPath,
  filename: envPath,
  loaded: true,
  exports: {
    getEnv() {
      return { smtp: { host: 'smtp.test', port: 587, secure: false, user: 'user', password: 'pass', from: 'TrendFusion <orders@test.invalid>' } };
    },
  },
};

const { sendOrderConfirmationEmail, sendOrderStatusEmail } = require('../src/modules/identity/auth.mailer');

const order = {
  _id: 'order-id',
  orderNumber: 'TF-ORDER-1',
  status: 'SHIPPED',
  items: [{
    _id: 'item-id',
    productName: 'Linen shirt',
    sku: 'LINEN-01',
    size: 'M',
    color: 'Olive',
    quantity: 2,
    fulfillmentStatus: 'SHIPPED',
    trackingNumber: 'TRACK-123',
  }],
};

test('confirmation email uses existing SMTP transport and includes order and product details', async () => {
  sentMessages.length = 0;
  await sendOrderConfirmationEmail({ to: 'customer@test.invalid', order });

  assert.equal(transportOptions.host, 'smtp.test');
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].to, 'customer@test.invalid');
  assert.match(sentMessages[0].subject, /TF-ORDER-1/);
  assert.match(sentMessages[0].text, /Order ID: order-id/);
  assert.match(sentMessages[0].text, /Linen shirt/);
  assert.match(sentMessages[0].text, /Quantity: 2/);
  assert.match(sentMessages[0].text, /Tracking: TRACK-123/);
});

test('status email identifies the updated item status and tracking number', async () => {
  sentMessages.length = 0;
  await sendOrderStatusEmail({ to: 'customer@test.invalid', order, itemId: 'item-id' });

  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].subject, /SHIPPED/);
  assert.match(sentMessages[0].text, /Linen shirt: SHIPPED \(tracking: TRACK-123\)/);
});
