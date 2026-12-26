const test = require('node:test');
const assert = require('node:assert/strict');
const Coupon = require('../src/database/models/coupon.model');
const orderService = require('../src/modules/orders/order.service');

test('available coupon lookup selects currently valid, unexhausted public display fields', async () => {
  const originalFind = Coupon.find;
  const calls = { filters: [] };
  const expiresAt = new Date('2027-01-15T00:00:00.000Z');
  Coupon.find = (filter) => {
    calls.filter = filter;
    calls.filters.push(filter);
    return {
      select(fields) {
        calls.fields = fields;
        return this;
      },
      sort(sort) {
        calls.sort = sort;
        return this;
      },
      async lean() {
        return [{
          _id: 'coupon-id', code: 'STYLE10', description: 'Selected fashion items', currency: 'INR',
          discountType: 'percent', discountValue: 1000, minimumOrderMinorUnits: 150000,
          maximumDiscountMinorUnits: 50000, expiresAt,
        }];
      },
    };
  };

  try {
    const result = await orderService.listAvailableCoupons();
    const now = new Date();
    assert.equal(calls.filter.isActive, true);
    assert.ok(calls.filter.startsAt.$lte instanceof Date);
    assert.ok(calls.filter.expiresAt.$gt instanceof Date);
    assert.ok(calls.filter.startsAt.$lte <= now);
    assert.equal(calls.filter.expiresAt.$gt.getTime(), calls.filter.startsAt.$lte.getTime());
    assert.deepEqual(calls.filter.$or, [
      { usageLimit: null },
      { $expr: { $lt: ['$usageCount', '$usageLimit'] } },
    ]);
    for (const field of ['code', 'description', 'currency', 'discountType', 'discountValue', 'minimumOrderMinorUnits', 'maximumDiscountMinorUnits', 'expiresAt']) {
      assert.ok(calls.fields.includes(field), `${field} must be projected for display`);
    }
    assert.deepEqual(calls.sort, { expiresAt: 1, code: 1 });
    assert.deepEqual(result.items, [{
      id: 'coupon-id', code: 'STYLE10', description: 'Selected fashion items', currency: 'INR',
      discountType: 'percent', discountValue: 1000, minimumOrderMinorUnits: 150000,
      maximumDiscountMinorUnits: 50000, expiresAt,
    }]);

    await orderService.listAvailableCoupons(' save300 ');
    assert.equal(calls.filters[1].code, 'SAVE300');
    assert.equal(calls.filters[1].isActive, true);
    assert.ok(calls.filters[1].startsAt.$lte instanceof Date);
    assert.ok(calls.filters[1].expiresAt.$gt instanceof Date);
  } finally {
    Coupon.find = originalFind;
  }
});
