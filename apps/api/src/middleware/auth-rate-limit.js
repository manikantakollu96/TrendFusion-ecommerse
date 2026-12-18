const rateLimit = require('express-rate-limit');
const { sendFailure } = require('../utils/api-response');
const { createRateLimitStore } = require('./shared-rate-limit-store');

const common = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res) {
    sendFailure(res, { status: 429, message: 'Too many authentication attempts. Try again later.', errors: [{ code: 'RATE_LIMITED', requestId: req.id }] });
  },
};

const loginLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 10, store: createRateLimitStore('auth-login') });
const registrationLimiter = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 5, store: createRateLimitStore('auth-registration') });
const otpLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 5, store: createRateLimitStore('auth-otp') });
const resetLimiter = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 5, store: createRateLimitStore('auth-reset') });
const refreshLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 60, store: createRateLimitStore('auth-refresh') });

module.exports = { loginLimiter, registrationLimiter, otpLimiter, resetLimiter, refreshLimiter };
