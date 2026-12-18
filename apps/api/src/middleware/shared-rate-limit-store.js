const { createHash } = require('node:crypto');

const incrementScript = [
  "local hits = redis.call('INCR', KEYS[1])",
  "local ttl = redis.call('PTTL', KEYS[1])",
  "if hits == 1 or ttl < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); ttl = ARGV[1] end",
  'return { hits, ttl }',
].join('\n');

const decrementScript = [
  "local hits = redis.call('DECR', KEYS[1])",
  "if hits <= 0 then redis.call('DEL', KEYS[1]); return 0 end",
  'return hits',
].join('\n');

class UpstashRateLimitStore {
  constructor({ prefix, url, token }) {
    this.prefix = prefix;
    this.url = url;
    this.token = token;
    this.windowMs = 60000;
    // This store is shared by Function instances; there is no process-local key map.
    this.localKeys = false;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async run(command) {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(2500),
    });
    const payload = await response.json();
    if (!response.ok || payload.error) throw new Error('Shared rate-limit store request failed');
    return payload.result;
  }

  makeKey(key) {
    const digest = createHash('sha256').update(String(key)).digest('hex');
    return `${this.prefix}:${digest}`;
  }

  async increment(key) {
    const result = await this.run(['EVAL', incrementScript, '1', this.makeKey(key), String(this.windowMs)]);
    if (!Array.isArray(result) || result.length < 2) throw new Error('Shared rate-limit store returned an invalid response');
    const ttl = Math.max(0, Number(result[1]));
    return { totalHits: Number(result[0]), resetTime: new Date(Date.now() + ttl) };
  }

  async decrement(key) {
    await this.run(['EVAL', decrementScript, '1', this.makeKey(key)]);
  }

  async resetKey(key) {
    await this.run(['DEL', this.makeKey(key)]);
  }
}

function createRateLimitStore(prefix) {
  const { rateLimitStore } = require('../config/env').getEnv();
  if (!rateLimitStore) return undefined;
  return new UpstashRateLimitStore({ ...rateLimitStore, prefix: `trendfusion:${prefix}` });
}

module.exports = { UpstashRateLimitStore, createRateLimitStore };
