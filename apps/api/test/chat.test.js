const test = require('node:test');
const assert = require('node:assert/strict');
const { chatMessageSchema } = require('../src/modules/chat/chat.schemas');
const { faqEntries } = require('../src/modules/chat/chat.faq');
const {
  askProvider,
  buildProductQuery,
  correctCommonSearchMisspellings,
  getAccountSummary,
  getProductContext,
  parseAccountRequest,
  productContext,
  resolveDeterministicAnswer,
  reply,
} = require('../src/modules/chat/chat.service');

test('chat message validation trims text and rejects empty, oversized, or extra fields', () => {
  assert.equal(chatMessageSchema.parse({ message: '  Find blue shirts  ' }).message, 'Find blue shirts');
  assert.equal(chatMessageSchema.safeParse({ message: '  ' }).success, false);
  assert.equal(chatMessageSchema.safeParse({ message: 'x'.repeat(1001) }).success, false);
  assert.equal(chatMessageSchema.safeParse({ message: 'help', conversationId: 'ignored' }).success, false);
  assert.equal(chatMessageSchema.safeParse({ message: 'help', history: Array.from({ length: 7 }, () => ({ role: 'user', content: 'hi' })) }).success, false);
  assert.equal(chatMessageSchema.safeParse({ message: 'help', history: Array.from({ length: 4 }, () => ({ role: 'user', content: 'x'.repeat(800) })) }).success, false);
});

test('chat FAQ context includes signed-in order tracking guidance without outdated messaging', () => {
  assert.equal(faqEntries.length, 9);
  const answer = faqEntries.find((entry) => entry.question.includes('order status')).answer;
  assert.match(answer, /sign in/i);
  assert.match(answer, /order status and tracking/i);
  assert.doesNotMatch(answer, /not available in this chat yet/i);
});

test('policy and support questions return deterministic answers from verified project settings', async () => {
  const cases = [
    ['Which payment methods can I use?', /Razorpay in Test Mode.*Cash on Delivery.*eligible products and locations/s],
    ['Can I cancel my order?', /PENDING.*no item fulfillment has started.*paid Razorpay order requires a refund/s],
    ['What is the return or refund policy?', /does not have a verified general return or refund policy/i],
    ['How much is shipping and when will it arrive?', /shipping charge of zero.*does not provide a verified delivery-time estimate/s],
    ['How do I contact support?', /trendfusion\.support@gmail\.com/],
  ];

  for (const [message, expected] of cases) {
    assert.match(resolveDeterministicAnswer(message), expected, message);
    const result = await reply(message, {
      askProvider: async () => { throw new Error('deterministic policy answer must bypass Gemini'); },
      searchPublicProducts: async () => { throw new Error('policy answer must not search products'); },
    });
    assert.match(result.message, expected, message);
    assert.deepEqual(result.products, []);
  }
  assert.match(resolveDeterministicAnswer('What paymant options are available?'), /Razorpay in Test Mode/i);
});

test('seller, product-discovery, and marketplace questions use verified FAQ answers', () => {
  assert.match(resolveDeterministicAnswer('How can I become a seller?'), /seller registration page/i);
  assert.match(resolveDeterministicAnswer('How do I find a product?'), /search bar.*styles or brands/i);
  assert.match(resolveDeterministicAnswer('What is TrendFusion?'), /multi-vendor fashion e-commerce marketplace/i);
  assert.doesNotMatch(resolveDeterministicAnswer('What is TrendFusion?'), /analytics platform/i);
  assert.match(resolveDeterministicAnswer('What is the seller commission?'), /do not have verified seller commission/i);
});

test('marketplace summary follow-up returns three lines from the verified FAQ', async () => {
  let providerCalls = 0;
  const response = await reply('give me in 3 lines', {
    history: [
      { role: 'user', content: 'What is TrendFusion?' },
      { role: 'assistant', content: faqEntries.find((entry) => entry.topic === 'marketplace').answer },
    ],
    askProvider: async () => { providerCalls += 1; throw new Error('verified marketplace summary should be deterministic'); },
  });

  assert.equal(response.message.split('\n').length, 3);
  assert.match(response.message, /multi-vendor fashion e-commerce marketplace/);
  assert.match(response.message, /browse apparel and search by style or brand/);
  assert.match(response.message, /Marketplace sellers list the products/);
  assert.doesNotMatch(response.message, /analytics platform|payment|return policy/i);
  assert.equal(providerCalls, 0);
});

test('Gemini prompt grounds response-format follow-ups and forbids invented project details', async () => {
  let requestBody;
  const response = await reply('summarize', {
    history: [
      { role: 'user', content: 'What does TrendFusion do?' },
      { role: 'assistant', content: 'TrendFusion is a multi-vendor fashion e-commerce marketplace.' },
    ],
    askProvider: async (_message, _products, _fetch, _ai, history) => {
      assert.equal(history.at(-1).content, 'TrendFusion is a multi-vendor fashion e-commerce marketplace.');
      await askProvider('summarize', [], async (_url, options) => {
        requestBody = JSON.parse(options.body);
        return new Response(JSON.stringify({ choices: [{ message: { content: 'TrendFusion is a fashion marketplace.' } }] }), { status: 200 });
      }, {
        configured: true,
        apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
        apiKey: 'server-secret',
        model: 'gemini-3.1-flash-lite',
      }, history);
      return 'TrendFusion is a fashion marketplace.';
    },
  });

  assert.match(response.message, /fashion marketplace/);
  assert.match(requestBody.messages[0].content, /summarize or reformat.*preceding assistant response/i);
  assert.match(requestBody.messages[0].content, /never describe it as an analytics platform/i);
  assert.match(requestBody.messages[0].content, /Never invent.*product features.*business information/i);
});

test('deterministic answers do not override authenticated order-status lookup', async () => {
  await assert.rejects(
    reply('What is the delivery status of my order?'),
    (error) => error.status === 401 && error.code === 'AUTHENTICATION_REQUIRED',
  );
});

test('product context includes only public-facing available product fields', () => {
  const result = productContext({
    id: 'p1', slug: 'blue-shirt', name: 'Blue Shirt', brand: 'Trendwear', audience: 'MEN',
    category: { name: 'Shirts' }, currency: 'INR', images: [{ url: 'https://images.example/shirt.jpg', altText: 'Blue shirt' }],
    variants: [
      { isActive: true, available: true, size: 'M', priceMinorUnits: 200000, discountPriceMinorUnits: 150000 },
      { isActive: true, available: true, size: 'L', priceMinorUnits: 200000 },
      { isActive: false, available: false, size: 'XL', priceMinorUnits: 200000 },
    ],
    seller: { privateData: 'excluded' },
  });

  assert.deepEqual(result, {
    id: 'p1', name: 'Blue Shirt', brand: 'Trendwear', audience: 'MEN', category: 'Shirts',
    priceMinorUnits: 150000, priceDisplay: '₹1,500.00', currency: 'INR', availableSizes: ['M', 'L'],
    available: true, availability: 'In stock',
    imageUrl: 'https://images.example/shirt.jpg', imageAlt: 'Blue shirt',
    productPath: '/product/blue-shirt',
  });
  assert.equal(Object.hasOwn(result, 'seller'), false);
});

test('product context keeps the price for out-of-stock items and reports availability separately', () => {
  const result = productContext({
    id: 'p2', slug: 'kids-dress', name: 'Kids Dress', currency: 'INR', variants: [
      { isActive: true, available: false, size: '6Y', priceMinorUnits: 125000, discountPriceMinorUnits: null },
    ],
  });
  assert.equal(result.priceMinorUnits, 125000);
  assert.equal(result.priceDisplay, '₹1,250.00');
  assert.equal(result.available, false);
  assert.equal(result.availability, 'Out of stock');
  assert.deepEqual(result.availableSizes, []);
});

test('natural-language product searches become structured public catalog filters', async () => {
  const categories = [
    {
      id: 'men-root', name: 'Clothing', audience: 'MEN',
      subcategories: [{ id: 'men-shirts', name: 'Shirts' }],
    },
    {
      id: 'kids-root', name: 'Kids Clothing', audience: 'KIDS',
      subcategories: [{ id: 'kids-dresses', name: 'Dresses' }],
    },
  ];
  const getCategories = async (audience) => categories.filter((category) => !audience || category.audience === audience);

  const mens = await buildProductQuery('show me blue men’s shirts size M under ₹2,000', getCategories);
  assert.deepEqual(mens, {
    page: 1, limit: 5, sort: 'popular', audience: 'MEN', category: 'men-root', subcategory: 'men-shirts',
    size: 'M', color: 'blue', maxPrice: 200000, q: 'Shirts',
  });

  const kids = await buildProductQuery('kids dresses size 8 under Rs. 1,500', getCategories);
  assert.deepEqual(kids, {
    page: 1, limit: 5, sort: 'popular', audience: 'KIDS', category: 'kids-root', subcategory: 'kids-dresses',
    size: '8Y', maxPrice: 150000, q: 'Dresses',
  });
  assert.deepEqual(await buildProductQuery('shirts between ₹1,000 and ₹2,500', getCategories), {
    page: 1, limit: 5, sort: 'popular', category: 'men-root', subcategory: 'men-shirts',
    minPrice: 100000, maxPrice: 250000, q: 'Shirts',
  });
  assert.deepEqual(await buildProductQuery('mens dhirts', getCategories), {
    page: 1, limit: 5, sort: 'popular', audience: 'MEN', category: 'men-root', subcategory: 'men-shirts', q: 'Shirts',
  });
  assert.deepEqual(await buildProductQuery('casual shirts', getCategories), {
    page: 1, limit: 5, sort: 'popular', category: 'men-root', subcategory: 'men-shirts', q: 'casual',
  });
  assert.deepEqual(await buildProductQuery('women’s tees', async () => [{
    id: 'women-root', name: 'Women', audience: 'WOMEN',
    subcategories: [{ id: 'women-tshirts', name: 'T-Shirts' }],
  }]), {
    page: 1, limit: 5, sort: 'popular', audience: 'WOMEN', category: 'women-root', subcategory: 'women-tshirts', q: 'T-Shirts',
  });
  assert.deepEqual(await buildProductQuery('mens pants', async () => [{
    id: 'men-root', name: 'Men', audience: 'MEN',
    subcategories: [{ id: 'men-trousers', name: 'Trousers' }],
  }]), {
    page: 1, limit: 5, sort: 'popular', audience: 'MEN', category: 'men-root', subcategory: 'men-trousers', q: 'Trousers',
  });
  assert.equal(correctCommonSearchMisspellings('Show me mens dhirts'), 'Show me mens shirts');
  assert.equal(correctCommonSearchMisspellings('Show me tee shirts and froks'), 'Show me tee shirts and frocks');
  const allDepartments = await buildProductQuery('casual shirts', async () => [
    ...categories,
    { id: 'women-root', name: 'Women', audience: 'WOMEN', subcategories: [{ id: 'women-shirts', name: 'Shirts' }] },
  ]);
  assert.deepEqual(allDepartments, { page: 1, limit: 5, sort: 'popular', q: 'casual' });
});

test('product search reuses the public catalog service with bounded search parameters', async () => {
  let received;
  const products = [{ id: 'p1', slug: 'dress', name: 'Dress', variants: [], currency: 'INR' }];
  const result = await getProductContext(`Find ${'summer dresses '.repeat(20)}`, async (query) => {
    received = query;
    return { items: products };
  }, async () => []);

  assert.equal(received.page, 1);
  assert.equal(received.limit, 5);
  assert.equal(received.sort, 'popular');
  assert.equal(received.q, 'dress');
  assert.equal(result[0].id, 'p1');
});

test('kids dress searches retry related storefront categories without dropping variant filters', async () => {
  const categories = [{
    id: 'kids-root', name: 'Kids', audience: 'KIDS', subcategories: [
      { id: 'kids-dresses', name: 'Dresses' },
      { id: 'kids-frocks', name: 'Frocks' },
      { id: 'kids-gowns', name: 'Gowns' },
      { id: 'kids-ethnic', name: 'Ethnic Wear' },
    ],
  }];
  const calls = [];
  const product = {
    id: 'p-gown', slug: 'party-gown', name: 'Princess Party Gown', audience: 'KIDS', currency: 'INR',
    category: { name: 'Kids' },
    variants: [{ isActive: true, available: true, size: '8Y', priceMinorUnits: 100000 }],
  };
  const result = await getProductContext('kids dresses size 8 under ₹1,500', async (query) => {
    calls.push(query);
    return query.subcategory === 'kids-gowns' ? { items: [product] } : { items: [] };
  }, async () => categories);

  assert.equal(calls.length, 3);
  assert.equal(calls[0].subcategory, 'kids-dresses');
  assert.equal(calls[1].subcategory, 'kids-frocks');
  assert.equal(calls[2].subcategory, 'kids-gowns');
  assert.ok(!calls.some((query) => query.subcategory === 'kids-ethnic'));
  assert.ok(calls.every((query) => query.audience === 'KIDS' && query.size === '8Y' && query.maxPrice === 150000));
  assert.equal(result[0].name, 'Princess Party Gown');
  assert.equal(result[0].priceDisplay, '₹1,000.00');
  assert.equal(result[0].productPath, '/product/party-gown');
});

test('related category fallback preserves the user style, color, size, and price constraints', async () => {
  const categories = [{
    id: 'kids-root', name: 'Kids', audience: 'KIDS', subcategories: [
      { id: 'kids-dresses', name: 'Dresses' },
      { id: 'kids-frocks', name: 'Frocks' },
      { id: 'kids-gowns', name: 'Gowns' },
    ],
  }];
  const calls = [];
  const found = await getProductContext('casual blue kids dresses size 8 under 1500', async (query) => {
    calls.push(query);
    return { items: [] };
  }, async () => categories);

  assert.deepEqual(found, []);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.map(({ subcategory, q }) => [subcategory, q]), [
    ['kids-dresses', 'casual'], ['kids-frocks', 'casual'], ['kids-gowns', 'casual'],
  ]);
  assert.ok(calls.every((query) => query.audience === 'KIDS'
    && query.color === 'blue' && query.size === '8Y' && query.maxPrice === 150000));
});

test('gray and grey color aliases retry only the equivalent exact catalog color', async () => {
  const calls = [];
  const result = await getProductContext('grey mens shirts', async (query) => {
    calls.push(query);
    return query.color === 'gray' ? { items: [{
      id: 'gray-shirt', slug: 'gray-shirt', name: 'Gray Shirt', audience: 'MEN', currency: 'INR',
      variants: [{ isActive: true, available: true, color: 'Gray', priceMinorUnits: 100000 }],
    }] } : { items: [] };
  }, async () => [{
    id: 'men-root', name: 'Men', audience: 'MEN', subcategories: [{ id: 'men-shirts', name: 'Shirts' }],
  }]);

  assert.equal(calls.length, 2);
  assert.equal(calls[0].color, 'grey');
  assert.equal(calls[1].color, 'gray');
  assert.equal(calls[1].audience, 'MEN');
  assert.equal(calls[1].subcategory, 'men-shirts');
  assert.equal(result[0].name, 'Gray Shirt');
});

test('unqualified style plus category searches fan out across matching catalog departments', async () => {
  const categories = [
    { id: 'men-root', name: 'Men', audience: 'MEN', subcategories: [{ id: 'men-shirts', name: 'Shirts' }] },
    { id: 'women-root', name: 'Women', audience: 'WOMEN', subcategories: [{ id: 'women-shirts', name: 'Shirts' }] },
    { id: 'kids-root', name: 'Kids', audience: 'KIDS', subcategories: [{ id: 'kids-tops', name: 'T-Shirts' }] },
  ];
  const queries = [];
  const product = {
    id: 'p-casual', slug: 'casual-shirt', name: 'Maroon Checked Casual Shirt', audience: 'MEN', currency: 'INR',
    category: { name: 'Men' }, variants: [{ isActive: true, available: true, priceMinorUnits: 99900 }],
  };
  const results = await getProductContext('casual shirts', async (query) => {
    queries.push(query);
    return query.audience === 'MEN' ? { items: [product] } : { items: [] };
  }, async () => categories);

  assert.equal(queries.length, 2);
  assert.deepEqual(queries.map((query) => [query.audience, query.subcategory, query.q]), [
    ['MEN', 'men-shirts', 'casual'], ['WOMEN', 'women-shirts', 'casual'],
  ]);
  assert.deepEqual(results.map((item) => item.name), ['Maroon Checked Casual Shirt']);
});

test('FAQ-only chat skips product search and returns a stateless answer', async () => {
  let searched = false;
  const response = await reply('How do I become a seller?', {
    searchPublicProducts: async () => { searched = true; return { items: [] }; },
    askProvider: async () => { throw new Error('verified FAQ answers must not call Gemini'); },
  });

  assert.equal(searched, false);
  assert.deepEqual(response, {
    message: 'Start from the seller registration page and follow the steps to submit your details for review.',
    products: [],
  });
});

test('chat reply returns product cards separately from deterministic product text', async () => {
  const product = {
    id: 'p1', slug: 'blue-shirt', name: 'Blue Shirt', currency: 'INR',
    images: [{ url: 'https://images.example/blue-shirt.webp', altText: 'Blue shirt' }],
    variants: [{ isActive: true, available: true, size: 'M', priceMinorUnits: 150000 }],
  };
  const response = await reply('Find a blue shirt', {
    getPublicCategories: async () => [],
    searchPublicProducts: async () => ({ items: [product] }),
    askProvider: async () => { throw new Error('product search must not call Gemini'); },
  });

  assert.match(response.message, /price and availability.*card/i);
  assert.doesNotMatch(response.message, /Blue Shirt|In stock|1,500/);
  assert.equal(response.products.length, 1);
  assert.equal(response.products[0].name, 'Blue Shirt');
  assert.equal(response.products[0].imageUrl, 'https://images.example/blue-shirt.webp');
  assert.equal(response.products[0].productPath, '/product/blue-shirt');
});

test('recognized product searches return deterministic verified results without calling Gemini', async () => {
  let providerCalls = 0;
  const response = await reply('Show me kids dresses under 2000', {
    getPublicCategories: async () => [],
    searchPublicProducts: async () => ({ items: [{
      id: 'kids-dress', slug: 'kids-dress', name: 'Kids Floral Dress', currency: 'INR',
      variants: [{ isActive: true, available: true, priceMinorUnits: 149900 }],
    }] }),
    askProvider: async () => { providerCalls += 1; throw new Error('product search must not call Gemini'); },
  });

  assert.equal(providerCalls, 0);
  assert.match(response.message, /match.*price and availability.*card/i);
  assert.doesNotMatch(response.message, /Kids Floral Dress|In stock|1,499/);
  assert.equal(response.products.length, 1);
});

test('recognized product searches return a deterministic empty result without calling Gemini', async () => {
  let providerCalls = 0;
  const response = await reply('Find blue jackets', {
    getPublicCategories: async () => [],
    searchPublicProducts: async () => ({ items: [] }),
    askProvider: async () => { providerCalls += 1; throw new Error('empty search must not call Gemini'); },
  });

  assert.equal(providerCalls, 0);
  assert.match(response.message, /couldn.t find a match/i);
  assert.deepEqual(response.products, []);
});

test('catalog errors propagate instead of being reported as empty product results', async () => {
  const catalogError = new Error('catalog unavailable');
  let providerCalls = 0;
  await assert.rejects(reply('Find blue jackets', {
    getPublicCategories: async () => [],
    searchPublicProducts: async () => { throw catalogError; },
    askProvider: async () => { providerCalls += 1; return 'unexpected fallback'; },
  }), (error) => error === catalogError);
  assert.equal(providerCalls, 0);
});

test('coupon questions return verified active coupon details for guests and signed-in customers', async () => {
  const coupons = [{
    id: 'coupon-1', code: 'STYLE10', description: 'Selected fashion items', currency: 'INR',
    discountType: 'percent', discountValue: 1000, minimumOrderMinorUnits: 150000,
    maximumDiscountMinorUnits: 50000, expiresAt: new Date('2027-01-15T00:00:00.000Z'),
  }, {
    id: 'coupon-2', code: 'SAVE250', description: '', currency: 'INR',
    discountType: 'fixed', discountValue: 25000, minimumOrderMinorUnits: 0,
    maximumDiscountMinorUnits: null, expiresAt: new Date('2027-02-01T00:00:00.000Z'),
  }];
  let providerCalls = 0;
  let lookupCalls = 0;
  const dependencies = {
    listAvailableCoupons: async (...args) => {
      lookupCalls += 1;
      assert.deepEqual(args, []);
      return { items: coupons };
    },
    askProvider: async () => { providerCalls += 1; throw new Error('coupon lookup must not call Gemini'); },
  };

  const guestResponse = await reply('Show available coupons', dependencies);
  const customerResponse = await reply('Any active discount codes?', {
    ...dependencies,
    auth: { userId: 'signed-in-customer', role: 'USER' },
  });

  assert.equal(lookupCalls, 2);
  assert.equal(providerCalls, 0);
  assert.equal(guestResponse.products.length, 0);
  assert.match(guestResponse.message, /STYLE10\nDiscount: 10% off\nMinimum order: .*1,500\.00/);
  assert.match(guestResponse.message, /Maximum discount: .*500\.00/);
  assert.match(guestResponse.message, /Currency: INR/);
  assert.match(guestResponse.message, /Details: Selected fashion items/);
  assert.match(guestResponse.message, /Expires: 15 Jan 2027/);
  assert.match(customerResponse.message, /SAVE250\nDiscount: .*250\.00 off/);
});

test('coupon lookup handles empty results and catalog/database errors without Gemini fallback', async () => {
  let providerCalls = 0;
  const askProvider = async () => { providerCalls += 1; throw new Error('coupon lookup must not call Gemini'); };
  const empty = await reply('Are there any discount codes?', {
    listAvailableCoupons: async () => ({ items: [] }), askProvider,
  });
  assert.match(empty.message, /couldn.t find any active coupons/i);
  assert.deepEqual(empty.products, []);

  const lookupError = new Error('coupon lookup failed');
  await assert.rejects(reply('Show available coupons', {
    listAvailableCoupons: async () => { throw lookupError; }, askProvider,
  }), (error) => error === lookupError);
  assert.equal(providerCalls, 0);
  const typo = await reply('Show active cupons', {
    listAvailableCoupons: async () => ({ items: [] }),
    askProvider: async () => { throw new Error('coupon typo must not call Gemini'); },
  });
  assert.match(typo.message, /couldn.t find any active coupons/i);
});

test('product follow-ups retain prior catalog filters across refinement turns', async () => {
  let receivedQuery;
  const response = await reply('in red', {
    history: [
      { role: 'user', content: 'Show me kids dresses' },
      { role: 'assistant', content: 'I found matching dresses.' },
      { role: 'user', content: 'under 2000' },
    ],
    getPublicCategories: async () => [{
      id: 'kids-root', name: 'Kids', audience: 'KIDS', subcategories: [{ id: 'kids-dresses', name: 'Dresses' }],
    }],
    searchPublicProducts: async (query) => { receivedQuery = query; return { items: [] }; },
    askProvider: async () => { throw new Error('catalog follow-up must not call Gemini'); },
  });

  assert.equal(receivedQuery.audience, 'KIDS');
  assert.equal(receivedQuery.subcategory, 'kids-dresses');
  assert.equal(receivedQuery.maxPrice, 200000);
  assert.equal(receivedQuery.color, 'red');
  assert.match(response.message, /couldn.t find a match/i);
});

test('price-comparison follow-ups sort catalog results and answer from the first verified match', async () => {
  let receivedQuery;
  const response = await reply('Which of those is cheapest?', {
    history: [{ role: 'user', content: 'Show me kids dresses under 2000' }],
    getPublicCategories: async () => [{
      id: 'kids-root', name: 'Kids', audience: 'KIDS', subcategories: [{ id: 'kids-dresses', name: 'Dresses' }],
    }],
    searchPublicProducts: async (query) => {
      receivedQuery = query;
      return { items: [{
        id: 'kids-dress', slug: 'kids-dress', name: 'Kids Floral Dress', currency: 'INR',
        variants: [{ isActive: true, available: true, priceMinorUnits: 149900 }],
      }] };
    },
    askProvider: async () => { throw new Error('price comparison must use catalog sort'); },
  });

  assert.equal(receivedQuery.audience, 'KIDS');
  assert.equal(receivedQuery.maxPrice, 200000);
  assert.equal(receivedQuery.sort, 'price_asc');
  assert.match(response.message, /lowest-priced option is first/i);
});

test('coupon and seller follow-ups reuse verified service information', async () => {
  let couponLookups = 0;
  let providerCalls = 0;
  const couponResponse = await reply('When does it expire?', {
    history: [{ role: 'user', content: 'Show available coupons' }],
    listAvailableCoupons: async () => {
      couponLookups += 1;
      return { items: [{
        id: 'coupon-1', code: 'STYLE10', currency: 'INR', discountType: 'percent', discountValue: 1000,
        minimumOrderMinorUnits: 0, maximumDiscountMinorUnits: null, expiresAt: new Date('2027-01-15T00:00:00Z'),
      }] };
    },
    askProvider: async () => { providerCalls += 1; throw new Error('verified coupon follow-up must not call Gemini'); },
  });
  const sellerResponse = await reply('and commission?', {
    history: [{ role: 'user', content: 'How do I become a seller?' }],
    askProvider: async () => { providerCalls += 1; throw new Error('seller facts must stay grounded'); },
  });
  const sellerTimelineResponse = await reply('How long does approval take?', {
    history: [{ role: 'user', content: 'How do I become a seller?' }],
    askProvider: async () => { providerCalls += 1; throw new Error('seller review timing must not be invented'); },
  });

  assert.equal(couponLookups, 1);
  assert.match(couponResponse.message, /STYLE10/);
  assert.match(sellerResponse.message, /do not have verified seller commission/i);
  assert.match(sellerTimelineResponse.message, /does not specify a seller review timeline/i);
  assert.equal(providerCalls, 0);
});

test('explicit coupon-code questions and minimum-order follow-ups use an exact verified coupon lookup', async () => {
  const lookups = [];
  let productSearches = 0;
  let providerCalls = 0;
  const coupon = {
    id: 'save300-id', code: 'SAVE300', currency: 'INR', discountType: 'fixed', discountValue: 30000,
    minimumOrderMinorUnits: 120000, maximumDiscountMinorUnits: null,
    description: '', expiresAt: new Date('2027-02-01T00:00:00Z'),
  };
  const dependencies = {
    listAvailableCoupons: async (code) => {
      lookups.push(code);
      return { items: code === 'SAVE300' ? [coupon] : [] };
    },
    searchPublicProducts: async () => { productSearches += 1; return { items: [] }; },
    askProvider: async () => { providerCalls += 1; throw new Error('coupon facts must not go to Gemini'); },
  };

  const initial = await reply('Can I use SAVE300 for clothes?', dependencies);
  assert.match(initial.message, /SAVE300/);
  assert.match(initial.message, /300.00 off/);
  assert.match(initial.message, /minimum order:.*1,200.00/i);
  assert.match(initial.message, /Expires: 1 Feb 2027/);
  assert.match(initial.message, /no structured product-category eligibility field/);
  assert.match(initial.message, /Checkout is the final authority/);
  assert.deepEqual(initial.products, []);

  const followUp = await reply('What is the minimum order?', {
    ...dependencies,
    history: [{ role: 'user', content: 'Can I use SAVE300 for clothes?' }],
  });
  assert.match(followUp.message, /minimum order:.*1,200.00/i);
  assert.deepEqual(lookups, ['SAVE300', 'SAVE300']);
  assert.equal(productSearches, 0);
  assert.equal(providerCalls, 0);

  const directMinimum = await reply('What is the minimum order for SAVE300?', dependencies);
  assert.match(directMinimum.message, /minimum order:.*1,200.00/i);
  assert.deepEqual(lookups, ['SAVE300', 'SAVE300', 'SAVE300']);
});

test('WELCOME20 availability and eligibility follow-ups stay on the verified coupon route', async () => {
  const lookups = [];
  let productSearches = 0;
  const coupon = {
    id: 'welcome20-id', code: 'WELCOME20', currency: 'INR', discountType: 'percent', discountValue: 2000,
    minimumOrderMinorUnits: 100000, maximumDiscountMinorUnits: 50000,
    description: 'New customer offer', expiresAt: new Date('2027-03-01T00:00:00Z'),
  };
  const dependencies = {
    listAvailableCoupons: async (code) => {
      lookups.push(code);
      return { items: code === 'WELCOME20' ? [coupon] : [] };
    },
    searchPublicProducts: async () => { productSearches += 1; return { items: [] }; },
    askProvider: async () => { throw new Error('coupon availability and eligibility must not go to Gemini'); },
  };

  const available = await reply('Is WELCOME20 available?', dependencies);
  assert.match(available.message, /WELCOME20/);
  assert.match(available.message, /Discount: 20% off/);

  const eligibility = await reply('Can I use it on clothes?', {
    ...dependencies,
    history: [{ role: 'user', content: 'Is WELCOME20 available?' }],
  });
  assert.match(eligibility.message, /WELCOME20/);
  assert.match(eligibility.message, /checkout is the final authority/i);
  assert.deepEqual(lookups, ['WELCOME20', 'WELCOME20']);
  assert.equal(productSearches, 0);
});

test('unknown or unavailable coupon codes are not replaced with another coupon or AI answer', async () => {
  let receivedCode;
  const response = await reply('Can I apply NOTREAL300 to dresses?', {
    listAvailableCoupons: async (code) => { receivedCode = code; return { items: [] }; },
    searchPublicProducts: async () => { throw new Error('explicit coupon codes must not search products'); },
    askProvider: async () => { throw new Error('coupon availability must not go to Gemini'); },
  });

  assert.equal(receivedCode, 'NOTREAL300');
  assert.match(response.message, /couldn.t verify NOTREAL300 as an active coupon/);
});

test('order follow-ups reuse the current authenticated customer scope', async () => {
  let requestedUserId;
  const response = await reply('and tracking?', {
    auth: { userId: 'current-session-user', role: 'USER' },
    history: [{ role: 'user', content: 'Show my recent orders' }],
    accountServices: {
      listCustomerChatOrders: async (userId) => {
        requestedUserId = userId;
        return [{ orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED', items: [] }];
      },
    },
    askProvider: async () => { throw new Error('account follow-up must not call Gemini'); },
  });

  assert.equal(requestedUserId, 'current-session-user');
  assert.match(response.message, /orders I found for you/i);
  assert.equal(response.orders[0].orderNumber, 'TF-ABC123-12AB34CD');

  const statusResponse = await reply('and what about status?', {
    auth: { userId: 'current-session-user', role: 'USER' },
    history: [{ role: 'user', content: 'Show my recent orders' }],
    accountServices: {
      listCustomerChatOrders: async (userId) => {
        assert.equal(userId, 'current-session-user');
        return [{ orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED', items: [] }];
      },
    },
    askProvider: async () => { throw new Error('order status follow-up must not call Gemini'); },
  });
  assert.equal(statusResponse.orders[0].status, 'SHIPPED');

  const deliveryResponse = await reply('when will it arrive?', {
    auth: { userId: 'current-session-user', role: 'USER' },
    history: [{ role: 'user', content: 'Show my recent orders' }],
    accountServices: {
      listCustomerChatOrders: async (userId) => {
        assert.equal(userId, 'current-session-user');
        return [{ orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED', items: [] }];
      },
    },
    askProvider: async () => { throw new Error('delivery follow-up must stay in account lookup'); },
  });
  assert.equal(deliveryResponse.orders[0].status, 'SHIPPED');
});

test('general AI follow-ups receive bounded history without account-related messages', async () => {
  let receivedHistory;
  const response = await reply('Tell me more about that', {
    history: [
      { role: 'user', content: 'What is TrendFusion?' },
      { role: 'assistant', content: 'It is an online fashion marketplace.' },
      { role: 'user', content: 'Show my recent orders TF-ABC123-12AB34CD' },
      { role: 'assistant', content: 'Here are your matching orders.' },
    ],
    askProvider: async (_message, _products, _fetch, _ai, history) => {
      receivedHistory = history;
      return 'TrendFusion helps customers browse marketplace fashion products.';
    },
  });

  assert.match(response.message, /browse marketplace fashion products/);
  assert.equal(receivedHistory.some((entry) => /orders|TF-ABC123/i.test(entry.content)), false);
  assert.equal(receivedHistory.some((entry) => /What is TrendFusion/i.test(entry.content)), true);
});

test('chat account questions require a verified customer session and reject other roles', async () => {
  await assert.rejects(
    reply('What is in my cart?'),
    (error) => error.status === 401 && error.code === 'AUTHENTICATION_REQUIRED',
  );
  await assert.rejects(
    reply('What is in my cart?', { auth: { userId: 'seller-user', role: 'SELLER' } }),
    (error) => error.status === 403 && error.code === 'CUSTOMER_ACCOUNT_REQUIRED',
  );
  assert.equal(parseAccountRequest('How many items are in my wishlist?').wishlist, true);
  assert.equal(parseAccountRequest('What is the status of order TF-ABC123-12AB34CD').orderNumber, 'TF-ABC123-12AB34CD');
  assert.equal(chatMessageSchema.safeParse({ message: 'What is in my cart?', userId: 'someone-else' }).success, false);
});

test('order intent distinguishes explicit counts from recent order and status requests', () => {
  for (const message of ['Show my recent orders', 'Show my recent orders status', 'Show recent orders', 'What is the status of my orders?']) {
    const request = parseAccountRequest(message);
    assert.equal(request.orders, true, message);
    assert.equal(request.orderStatus, true, message);
  }

  for (const message of ['How many orders have I placed?', 'Count my orders', 'What is the total number of orders?']) {
    const request = parseAccountRequest(message);
    assert.equal(request.orders, true, message);
    assert.equal(request.orderStatus, false, message);
    assert.equal(request.orderCount, true, message);
  }
});

test('customer account summary uses only the authenticated user ID and reduces order fields', async () => {
  const userId = 'authenticated-user-id';
  const calls = [];
  const request = parseAccountRequest('How many items are in my cart and wishlist, and track my order?');
  const summary = await getAccountSummary(request, userId, {
    countCartItems: async (id) => { calls.push(['cart-count', id]); return 3; },
    countWishlistItems: async (id) => { calls.push(['wishlist-count', id]); return 4; },
    countCustomerOrders: async (id) => { calls.push(['order-count', id]); return 2; },
    listCustomerChatOrders: async (id, options) => {
      calls.push(['orders', id, options]);
      return [{
          orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED', userId: 'private-user-id', paymentId: 'private-payment-id',
          shippingAddress: { line1: 'private address' },
          items: [{ _id: 'private-item-id', productName: 'Blue Shirt', fulfillmentStatus: 'SHIPPED', trackingNumber: 'TRACK-123', lineTotalMinorUnits: 500000 }],
        }];
    },
  });

  assert.equal(calls.length, 4);
  assert.ok(calls.every((call) => call[1] === userId));
  assert.equal(calls.find((call) => call[0] === 'orders')[2].limit, 5);
  assert.deepEqual(summary, {
    cartCount: 3,
    wishlistCount: 4,
    orderCount: 2,
    recentOrders: [{
      orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED',
      items: [{ productName: 'Blue Shirt', fulfillmentStatus: 'SHIPPED', trackingNumber: 'TRACK-123' }],
    }],
  });
  const response = await reply('Track my order', {
    auth: { userId, role: 'USER' },
    accountServices: {
      countCartItems: async () => 0,
      countWishlistItems: async () => 0,
      countCustomerOrders: async () => 1,
      listCustomerChatOrders: async () => summary.recentOrders,
    },
    askProvider: async () => { throw new Error('account questions must not be sent to Gemini'); },
  });
  assert.match(response.message, /orders I found for you/i);
  assert.deepEqual(response.products, []);
  assert.deepEqual(response.orders, summary.recentOrders);
  assert.equal(Object.hasOwn(response.orders[0], 'paymentId'), false);
  assert.equal(Object.hasOwn(response.orders[0], 'shippingAddress'), false);
});

test('recent order and status requests return owned order cards while count requests return only a count', async () => {
  const calls = [];
  const services = {
    countCustomerOrders: async (userId) => {
      calls.push({ userId, options: { type: 'count' } });
      return 7;
    },
    listCustomerChatOrders: async (userId, options) => {
      calls.push({ userId, options });
      return [{
          orderNumber: 'TF-ABC123-12AB34CD', status: 'SHIPPED',
          items: [{ productName: 'Blue Shirt', fulfillmentStatus: 'SHIPPED', trackingNumber: 'TRACK-123' }],
        }];
    },
  };

  const details = await reply('Show my recent orders status', {
    auth: { userId: 'session-customer', role: 'USER' }, accountServices: services,
  });
  assert.match(details.message, /orders I found for you/i);
  assert.equal(details.orders.length, 1);
  assert.equal(details.orders[0].orderNumber, 'TF-ABC123-12AB34CD');
  assert.equal(calls[0].userId, 'session-customer');
  assert.equal(calls[0].options.limit, 5);

  const combined = await reply('How many orders and track my order?', {
    auth: { userId: 'session-customer', role: 'USER' }, accountServices: services,
  });
  assert.match(combined.message, /You have placed 7 orders/);
  assert.equal(combined.orders.length, 1);

  const count = await reply('Show my recent orders count', {
    auth: { userId: 'session-customer', role: 'USER' }, accountServices: services,
  });
  assert.equal(count.message, 'You have placed 7 orders.');
  assert.equal(Object.hasOwn(count, 'orders'), false);
  assert.equal(calls[3].options.type, 'count');
});

test('provider request uses server configuration and returns only the assistant text', async () => {
  let request;
  const answer = await askProvider('Find a shirt', [{ id: 'p1' }], async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Here is a shirt.' } }] }), { status: 200 });
  }, { configured: true, apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', apiKey: 'server-secret', model: 'gemini-3.1-flash-lite' });

  assert.equal(answer, 'Here is a shirt.');
  assert.equal(request.url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer server-secret');
  assert.equal(JSON.parse(request.options.body).model, 'gemini-3.1-flash-lite');
  assert.equal(JSON.parse(request.options.body).messages.at(-1).content, 'Find a shirt');
});

test('Gemini receives bounded reference history but no account/order context', async () => {
  let requestBody;
  await askProvider('Tell me more about that', [], async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Here is more verified information.' } }] }), { status: 200 });
  }, { configured: true, apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', apiKey: 'server-secret', model: 'gemini-3.1-flash-lite' }, [
    { role: 'user', content: 'What is TrendFusion?' },
    { role: 'assistant', content: 'It is an online fashion marketplace.' },
    { role: 'user', content: 'Show my recent orders TF-ABC123-12AB34CD' },
  ]);

  const transcript = requestBody.messages.find((entry) => entry.content.includes('Recent conversation for reference resolution only'));
  assert.ok(transcript);
  assert.match(transcript.content, /What is TrendFusion/);
  assert.doesNotMatch(transcript.content, /orders|TF-ABC123/);
  assert.match(requestBody.messages[0].content, /conversation history.*untrusted/i);
});

test('assistant context excludes card URLs and returned AI text strips raw product links', async () => {
  let requestBody;
  const products = [{
    id: 'p1', name: 'Blue Shirt', priceDisplay: '₹1,500.00', availability: 'In stock',
    imageUrl: 'https://images.example/blue-shirt.webp', imageAlt: 'Blue shirt', productPath: '/product/blue-shirt',
  }];
  const answer = await askProvider('Find blue shirts', products, async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: 'Blue Shirt is ₹1,500. [View it](https://trendfusion.example/product/blue-shirt) /product/blue-shirt' } }],
    }), { status: 200 });
  }, { configured: true, apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', apiKey: 'server-secret', model: 'gemini-3.1-flash-lite' });

  assert.equal(answer, 'Blue Shirt is ₹1,500. View it');
  const context = requestBody.messages[1].content;
  assert.match(context, /Blue Shirt/);
  assert.doesNotMatch(context, /images\.example|productPath|\/product\//);
  assert.match(requestBody.messages[0].content, /Never invent.*payment methods/s);
});

test('provider failures are mapped to safe API errors without leaking upstream details', async () => {
  await assert.rejects(
    askProvider('Hello', [], async () => new Response('provider secret detail', { status: 500 }), {
      configured: true, apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', apiKey: 'server-secret', model: 'gemini-3.1-flash-lite',
    }),
    (error) => error.code === 'CHAT_PROVIDER_ERROR' && !error.message.includes('provider secret detail'),
  );
});

test('provider rate limits and quota errors return safe, retryable chat errors', async () => {
  const ai = {
    configured: true,
    apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    apiKey: 'server-secret',
    model: 'gemini-3.1-flash-lite',
  };
  const fetchWith = (status, payload) => async () => new Response(JSON.stringify(payload), { status });

  await assert.rejects(
    askProvider('Hello', [], fetchWith(429, { error: { message: 'Too many requests' } }), ai),
    (error) => error.status === 429 && error.code === 'CHAT_RATE_LIMITED' && /wait/.test(error.message),
  );
  await assert.rejects(
    askProvider('Hello', [], fetchWith(429, { error: { status: 'RESOURCE_EXHAUSTED', message: 'quota private detail' } }), ai),
    (error) => error.status === 429 && error.code === 'CHAT_QUOTA_EXCEEDED' && !error.message.includes('private detail'),
  );
  await assert.rejects(
    askProvider('Hello', [], fetchWith(403, { error: { message: 'free tier quota unavailable' } }), ai),
    (error) => error.status === 429 && error.code === 'CHAT_QUOTA_EXCEEDED',
  );
});

test('provider timeouts return a distinct 504 while network failures remain temporary 502 errors', async () => {
  const ai = {
    configured: true,
    apiUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    apiKey: 'server-secret',
    model: 'gemini-3.1-flash-lite',
  };
  const timeout = new Error('provider request timed out');
  timeout.name = 'TimeoutError';

  await assert.rejects(
    askProvider('Show me kids dresses under 2000', [], async () => { throw timeout; }, ai),
    (error) => error.status === 504 && error.code === 'CHAT_PROVIDER_TIMEOUT' && /too long/.test(error.message),
  );
  await assert.rejects(
    askProvider('Show me kids dresses under 2000', [], async () => { throw new TypeError('network unavailable'); }, ai),
    (error) => error.status === 502 && error.code === 'CHAT_PROVIDER_UNAVAILABLE' && /try again shortly/.test(error.message),
  );
});
