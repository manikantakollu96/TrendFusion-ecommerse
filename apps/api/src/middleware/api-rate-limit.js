const rateLimit = require('express-rate-limit');
const { sendFailure } = require('../utils/api-response');
const { createRateLimitStore } = require('./shared-rate-limit-store');

const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  store: createRateLimitStore('api'),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res) {
    return sendFailure(res, {
      status: 429,
      message: 'Too many requests. Try again later.',
      errors: [{ code: 'RATE_LIMITED', requestId: req.id }],
    });
  },
});

module.exports = { apiRateLimit };
