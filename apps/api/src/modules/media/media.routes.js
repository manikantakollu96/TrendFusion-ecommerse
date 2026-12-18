const express = require('express');
const rateLimit = require('express-rate-limit');
const { sendFailure } = require('../../utils/api-response');
const { createRateLimitStore } = require('../../middleware/shared-rate-limit-store');
const controller = require('./media.controller');

const router = express.Router();
const imageRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  store: createRateLimitStore('media'),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res) {
    return sendFailure(res, {
      status: 429,
      message: 'Too many image requests. Try again later.',
      errors: [{ code: 'IMAGE_RATE_LIMITED', requestId: req.id }],
    });
  },
});

router.get('/cloudinary', imageRateLimit, controller.serveCloudinaryImage);

module.exports = router;
