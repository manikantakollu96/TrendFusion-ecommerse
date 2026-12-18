const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');

test('public product requests report database unavailability instead of timing out', async () => {
  await mongoose.disconnect();
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/products`);
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.errors[0].code, 'DATABASE_UNAVAILABLE');
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
