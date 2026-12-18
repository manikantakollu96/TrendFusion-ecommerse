const test = require('node:test');
const assert = require('node:assert/strict');
const { z } = require('zod');

const loggerPath = require.resolve('../src/utils/logger');
const loggedFields = [];

require.cache[loggerPath] = {
  id: loggerPath,
  filename: loggerPath,
  loaded: true,
  exports: { logger: { warn(fields) { loggedFields.push(fields); } } },
};

const { validateRequest } = require('../src/middleware/validate-request');

test('invalid request logging omits password and OTP values', () => {
  loggedFields.length = 0;
  const middleware = validateRequest({
    body: z.object({
      password: z.string().min(12),
      otp: z.string().regex(/^\d{6}$/),
    }).strict(),
  });
  const req = {
    body: { password: 'PASSWORD_SECRET_MARKER', otp: 'OTP_SECRET_MARKER' },
    params: {},
    safeQuery: {},
    method: 'POST',
    originalUrl: '/auth/reset',
    id: 'validation-test',
  };
  const res = {
    statusCode: 0,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };

  middleware(req, res, () => assert.fail('Invalid input must not reach the next handler.'));

  assert.equal(res.statusCode, 400);
  assert.ok(loggedFields.length > 0);
  const serializedLog = JSON.stringify(loggedFields);
  assert.equal(serializedLog.includes('PASSWORD_SECRET_MARKER'), false);
  assert.equal(serializedLog.includes('OTP_SECRET_MARKER'), false);
  assert.equal(serializedLog.includes('requestBody'), false);
  assert.equal(serializedLog.includes('validationIssue'), false);
});
