const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createProductSchema,
  publicListQuerySchema,
} = require('../src/modules/products/product.schemas');
const Product = require('../src/database/models/product.model');

const productInput = (size) => ({
  name: 'Kids cotton shirt',
  description: 'Soft cotton shirt for everyday play.',
  audience: 'KIDS',
  category: '64b000000000000000000001',
  subcategory: '64b000000000000000000002',
  images: [{ url: 'https://example.test/kids-shirt.jpg', position: 0 }],
  variants: [{
    sku: `KIDS-${size}`,
    size,
    color: 'Blue',
    stock: 3,
    priceMinorUnits: 1200,
  }],
  currency: 'INR',
});

test('accepts kids age sizes while retaining existing kids variant sizes', () => {
  for (const size of ['2Y', '4Y', '6Y', '8Y', '10Y', '12Y', '14Y', 'M']) {
    assert.equal(createProductSchema.safeParse(productInput(size)).success, true, `expected ${size} to remain valid`);
    assert.ok(Product.schema.path('variants').schema.path('size').enumValues.includes(size));
  }
});

test('accepts kids age sizes as public size filters', () => {
  const parsed = publicListQuerySchema.safeParse({ audience: 'KIDS', size: '10Y' });
  assert.equal(parsed.success, true);
});
