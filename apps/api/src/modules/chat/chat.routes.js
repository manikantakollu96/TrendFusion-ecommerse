const express = require('express');
const rateLimit = require('express-rate-limit');
const { validateRequest } = require('../../middleware/validate-request');
const { createRateLimitStore } = require('../../middleware/shared-rate-limit-store');
const { sendFailure } = require('../../utils/api-response');
const { optionalAuthenticate } = require('../../middleware/authenticate');
const controller = require('./chat.controller');
const { chatMessageSchema } = require('./chat.schemas');

const router = express.Router();
const chatRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  store: createRateLimitStore('chat'),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res) {
    return sendFailure(res, {
      status: 429,
      message: 'Too many chat requests. Try again later.',
      errors: [{ code: 'CHAT_RATE_LIMITED', requestId: req.id }],
    });
  },
});

router.post('/', chatRateLimit, optionalAuthenticate, validateRequest({ body: chatMessageSchema }), controller.reply);

module.exports = router;
