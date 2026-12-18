const nodemailer = require('nodemailer');
const { getEnv } = require('../../config/env');

let transport;

function getTransport() {
  if (!transport) {
    const { smtp } = getEnv();
    transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.password },
      tls: { minVersion: 'TLSv1.2' },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transport;
}

async function sendOtpEmail({ to, code, purpose, expiresMinutes }) {
  const { smtp } = getEnv();
  const isReset = purpose === 'password-reset';
  await getTransport().sendMail({
    from: smtp.from,
    to,
    subject: isReset ? 'TrendFusion password reset code' : 'Verify your TrendFusion email',
    text: `Your TrendFusion ${isReset ? 'password reset' : 'email verification'} code is ${code}. It expires in ${expiresMinutes} minutes. If you did not request this, ignore this message.`,
  });
}

function orderItemLines(items) {
  return items.map((item) => {
    const options = [item.size, item.color].filter(Boolean).join(' / ');
    const details = [
      `SKU: ${item.sku}`,
      options ? `Options: ${options}` : null,
      `Quantity: ${item.quantity}`,
      `Status: ${item.fulfillmentStatus}`,
      item.trackingNumber ? `Tracking: ${item.trackingNumber}` : null,
    ].filter(Boolean);
    return `- ${item.productName}\n  ${details.join('\n  ')}`;
  }).join('\n');
}

async function sendOrderEmail({ to, order, subject, message }) {
  const { smtp } = getEnv();
  const items = order.items || [];
  const itemSummary = orderItemLines(items);
  const statusDetails = items.map((item) => {
    const tracking = item.trackingNumber ? ` (tracking: ${item.trackingNumber})` : '';
    return `${item.productName}: ${item.fulfillmentStatus}${tracking}`;
  }).join('\n');
  await getTransport().sendMail({
    from: smtp.from,
    to,
    subject,
    text: [
      message,
      '',
      `Order ID: ${String(order._id)}`,
      `Order number: ${order.orderNumber}`,
      `Current order status: ${order.status}`,
      '',
      'Products:',
      itemSummary,
      '',
      'Item status:',
      statusDetails,
    ].join('\n'),
  });
}

async function sendOrderConfirmationEmail({ to, order }) {
  await sendOrderEmail({
    to,
    order,
    subject: `Order confirmation: ${order.orderNumber}`,
    message: 'Thank you for your order. Your order has been placed successfully.',
  });
}

async function sendOrderStatusEmail({ to, order, itemId }) {
  const item = order.items.find((entry) => String(entry._id) === String(itemId));
  if (!item) throw new Error('Updated order item is missing from the order email.');
  await sendOrderEmail({
    to,
    order,
    subject: `Order update: ${order.orderNumber} - ${item.fulfillmentStatus}`,
    message: `There is an update for ${item.productName}: ${item.fulfillmentStatus}${item.trackingNumber ? ` (tracking: ${item.trackingNumber})` : ''}.`,
  });
}

module.exports = { sendOtpEmail, sendOrderConfirmationEmail, sendOrderStatusEmail };
