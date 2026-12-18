const { ApiError } = require('../utils/api-error');

const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function assertSafeKeys(value, location, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  for (const [key, child] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.') || BLOCKED_KEYS.has(key)) {
      throw new ApiError(400, 'Request contains an unsupported field.', [{ field: location, message: 'MongoDB operators and dotted keys are not accepted.' }], 'UNSAFE_QUERY_KEY');
    }
    assertSafeKeys(child, location, seen);
  }
}

function mongoInjectionProtection(req, res, next) {
  try {
    assertSafeKeys(req.body, 'body');
    assertSafeKeys(req.query, 'query');
    assertSafeKeys(req.params, 'params');
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { mongoInjectionProtection };
