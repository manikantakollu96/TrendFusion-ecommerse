const test = require('node:test');
const assert = require('node:assert/strict');
const { Product } = require('../src/database/models');
const { publicListQuerySchema } = require('../src/modules/products/product.schemas');
const productService = require('../src/modules/products/product.service');

test('public product search matches product names, brands, and category names', async () => {
  const originalAggregate = Product.aggregate;
  let pipeline;
  Product.aggregate = async (stages) => {
    pipeline = stages;
    return [{ items: [], pagination: [] }];
  };

  try {
    await productService.listPublicProducts({ page: 1, limit: 5, q: 'linen', sort: 'oldest' });
  } finally {
    Product.aggregate = originalAggregate;
  }

  assert.equal(pipeline[0].$match.approvalStatus, 'approved');
  assert.equal(pipeline[0].$match.isPublished, true);
  assert.equal('$text' in pipeline[0].$match, false);
  const categorySearch = pipeline.find((stage) => stage.$match?.$or?.some((condition) => condition['categoryInfo.name']));
  assert.ok(categorySearch, 'expected a public category-name search stage');
  assert.ok(categorySearch.$match.$or.some((condition) => condition.name?.test('linen shirt')));
  assert.ok(categorySearch.$match.$or.some((condition) => condition.brand?.test('Linen Studio')));
  assert.ok(categorySearch.$match.$or.some((condition) => condition['categoryInfo.name']?.test('Linen')));
  assert.ok(categorySearch.$match.$or.some((condition) => condition['subcategoryInfo.name']?.test('Linen')));
});

test('public featured/deals query filters and ranks discounted featured products', async () => {
  const parsedQuery = publicListQuerySchema.parse({ page: '1', limit: '5', featured: 'true', rating: '4', sort: 'deals' });
  assert.equal(parsedQuery.featured, true);
  assert.equal(parsedQuery.rating, 4);

  const originalAggregate = Product.aggregate;
  let pipeline;
  Product.aggregate = async (stages) => {
    pipeline = stages;
    return [{ items: [], pagination: [] }];
  };

  try {
    await productService.listPublicProducts(parsedQuery);
  } finally {
    Product.aggregate = originalAggregate;
  }

  assert.equal(pipeline[0].$match.isFeatured, true);
  assert.deepEqual(pipeline[0].$match.ratingAverage, { $gte: 4 });
  assert.deepEqual(pipeline[0].$match.variants.$elemMatch.discountPriceMinorUnits, { $ne: null });
  const discountStage = pipeline.find((stage) => stage.$addFields?._discountRate);
  assert.ok(discountStage, 'expected a discount-rank calculation');
  const itemsFacet = pipeline.find((stage) => stage.$facet)?.$facet.items;
  assert.equal(itemsFacet[0].$sort._discountRate, -1);
});

test('public product pagination applies the requested page and reports the total page count', async () => {
  const query = publicListQuerySchema.parse({ page: '2', limit: '16', sort: 'latest' });
  const originalAggregate = Product.aggregate;
  let pipeline;
  Product.aggregate = async (stages) => {
    pipeline = stages;
    return [{ items: [], pagination: [{ total: 33 }] }];
  };

  let result;
  try {
    result = await productService.listPublicProducts(query);
  } finally {
    Product.aggregate = originalAggregate;
  }

  const itemsFacet = pipeline.find((stage) => stage.$facet)?.$facet.items;
  assert.equal(itemsFacet.find((stage) => '$skip' in stage).$skip, 16);
  assert.equal(itemsFacet.find((stage) => '$limit' in stage).$limit, 16);
  assert.deepEqual(result.pagination, { page: 2, limit: 16, total: 33, totalPages: 3 });
});
