const test = require('node:test');
const assert = require('node:assert/strict');
const { getMongooseConnectionOptions } = require('../src/database/connection-options');
const { UpstashRateLimitStore } = require('../src/middleware/shared-rate-limit-store');

test('serverless MongoDB pools remain bounded while local pool sizing is preserved', () => {
  assert.equal(getMongooseConnectionOptions({ serverless: true }).maxPoolSize, 5);
  assert.equal(getMongooseConnectionOptions({ serverless: true }).minPoolSize, 0);
  assert.equal(getMongooseConnectionOptions({ serverless: false }).maxPoolSize, 20);
});

test('Upstash rate-limit store sends an atomic increment and returns its reset time', async () => {
  const originalFetch = globalThis.fetch;
  const commands = [];
  globalThis.fetch = async (_url, options) => {
    commands.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ result: [3, 2500] }), { status: 200 });
  };

  try {
    const store = new UpstashRateLimitStore({ prefix: 'test', url: 'https://redis.example', token: 'test-token' });
    store.init({ windowMs: 5000 });
    const result = await store.increment('203.0.113.10');

    assert.equal(result.totalHits, 3);
    assert.ok(result.resetTime instanceof Date);
    assert.equal(commands.length, 1);
    assert.equal(commands[0][0], 'EVAL');
    assert.equal(commands[0][2], '1');
    assert.match(commands[0][3], /^test:[a-f0-9]{64}$/);
    assert.equal(commands[0][4], '5000');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
