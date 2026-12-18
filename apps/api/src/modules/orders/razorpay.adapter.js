const crypto = require('node:crypto');
const { getEnv } = require('../../config/env');
const { ApiError } = require('../../utils/api-error');

const isPlaceholder = (value) => !value || /replace|placeholder/i.test(value);

async function createOrder({ amountMinorUnits, currency, receipt }) {
  const config = getEnv();
  const env = config.razorpay;
  if (!Number.isInteger(amountMinorUnits) || amountMinorUnits < 0) throw new ApiError(400, 'Invalid payment amount.', [], 'INVALID_PAYMENT_AMOUNT');
  if (isPlaceholder(env.keyId) || isPlaceholder(env.keySecret)) {
    if (config.nodeEnv === 'production') throw new ApiError(503, 'Razorpay test credentials are not configured.', [], 'PAYMENT_CONFIGURATION_REQUIRED');
    // Local test adapter keeps the order workflow usable until test keys are configured.
    return { id: `test_order_${crypto.randomUUID().replace(/-/g, '')}`, amount: amountMinorUnits, currency, receipt, mode: 'test', simulated: true };
  }
  const authorization = Buffer.from(`${env.keyId}:${env.keySecret}`).toString('base64');
  let response;
  try {
    response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${authorization}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountMinorUnits, currency, receipt }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    throw new ApiError(502, 'Payment provider is unavailable.', [], 'PAYMENT_PROVIDER_UNAVAILABLE');
  }
  if (!response.ok) throw new ApiError(502, 'Payment provider could not create an order.', [], 'PAYMENT_PROVIDER_ERROR');
  const data = await response.json();
  return { id: data.id, amount: data.amount, currency: data.currency, receipt: data.receipt, mode: env.mode, simulated: false };
}

function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const config = getEnv();
  const { keySecret } = config.razorpay;
  if (config.nodeEnv === 'production' && isPlaceholder(keySecret)) throw new ApiError(503, 'Razorpay test secret is not configured.', [], 'PAYMENT_CONFIGURATION_REQUIRED');
  if (!orderId || !paymentId || !signature) throw new ApiError(400, 'Payment signature fields are required.', [], 'INVALID_PAYMENT_SIGNATURE');
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const actualBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  if (actualBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) {
    throw new ApiError(400, 'Payment signature verification failed.', [], 'INVALID_PAYMENT_SIGNATURE');
  }
  return true;
}

module.exports = { createOrder, verifyPaymentSignature };
