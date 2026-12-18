const test = require('node:test');
const assert = require('node:assert/strict');

const Coupon = require('../src/database/models/coupon.model');

function validCoupon() {
  return {
    code: 'SPRING10',
    currency: 'INR',
    discountType: 'percent',
    discountValue: 1000,
    maximumDiscountMinorUnits: 0,
    usageLimit: 1,
    startsAt: new Date('2026-01-01T00:00:00Z'),
    expiresAt: new Date('2026-12-31T23:59:59Z'),
  };
}

test('coupon creation document validates', async () => {
  const coupon = new Coupon(validCoupon());

  await assert.doesNotReject(coupon.validate());
});

test('coupon validation rejects an expiry before its start', async () => {
  const coupon = new Coupon({
    ...validCoupon(),
    expiresAt: new Date('2025-12-31T23:59:59Z'),
  });

  await assert.rejects(coupon.validate(), (error) => {
    assert.equal(error.errors.expiresAt.message, 'Expiry must be later than the start time');
    return true;
  });
});

test('coupon update document validates the changed discount', async () => {
  const coupon = new Coupon(validCoupon());
  coupon.discountValue = 10001;

  await assert.rejects(coupon.validate(), (error) => {
    assert.equal(error.errors.discountValue.message, 'Percentage discount must be expressed in basis points and cannot exceed 10000');
    return true;
  });
});
