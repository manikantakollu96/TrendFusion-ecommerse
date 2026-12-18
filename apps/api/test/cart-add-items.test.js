const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const modelsPath = require.resolve('../src/database/models');
const cartServicePath = require.resolve('../src/modules/cart/cart.service');
let savedCart;
let productFixtures;
let cartLookupCount;

class CartDocument {
  constructor({ user }) {
    this.user = user;
    this.items = [];
  }

  async save() {
    savedCart = this;
  }
}

const modelsModule = {
  id: modelsPath,
  filename: modelsPath,
  loaded: true,
  exports: {
    Cart: Object.assign(CartDocument, {
      findOne() {
        cartLookupCount += 1;
        if (cartLookupCount === 1) return { async session() { return null; } };
        return { async lean() { return null; } };
      },
    }),
    Product: {
      find({ _id }) {
        return {
          select() { return this; },
          async session() { return _id.$in.map((id) => ({ currency: productFixtures[String(id)].currency })); },
        };
      },
      findOne({ _id }) {
        return {
          async session() { return productFixtures[String(_id)]; },
        };
      },
    },
    SellerProfile: {
      exists() {
        return { async session() { return true; } };
      },
    },
  },
};

require.cache[modelsPath] = modelsModule;
mongoose.startSession = async () => ({
  async withTransaction(callback) { return callback(); },
  async endSession() {},
});
const cartService = require('../src/modules/cart/cart.service');

function resetFixtures() {
  savedCart = undefined;
  cartLookupCount = 0;
  productFixtures = {
    'product-1': {
      _id: 'product-1',
      seller: 'seller-1',
      currency: 'INR',
      variants: { id: (id) => id === 'variant-1' ? { isActive: true, stock: 5 } : undefined },
    },
    'product-2': {
      _id: 'product-2',
      seller: 'seller-2',
      currency: 'INR',
      variants: { id: (id) => id === 'variant-2' ? { isActive: true, stock: 1 } : undefined },
    },
  };
}

test('adds multiple currently available variants to the cart in one save', async () => {
  resetFixtures();

  await cartService.addItems('customer-1', [
    { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
    { productId: 'product-2', variantId: 'variant-2', quantity: 1 },
  ]);

  assert.equal(savedCart.user, 'customer-1');
  assert.deepEqual(savedCart.items, [
    { product: 'product-1', variantId: 'variant-1', quantity: 2 },
    { product: 'product-2', variantId: 'variant-2', quantity: 1 },
  ]);
});

test('does not save any cart changes when one requested variant is unavailable', async () => {
  resetFixtures();
  productFixtures['product-2'].variants.id = () => ({ isActive: true, stock: 0 });

  await assert.rejects(cartService.addItems('customer-1', [
    { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
    { productId: 'product-2', variantId: 'variant-2', quantity: 1 },
  ]), { code: 'INSUFFICIENT_STOCK' });

  assert.equal(savedCart, undefined);
});
