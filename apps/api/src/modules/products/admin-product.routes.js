const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./product.schemas');
const controller = require('./product.controller');

const router = express.Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/pending', validateRequest({ query: schemas.adminQueueQuerySchema }), controller.listPendingProducts);
router.patch(
  '/:productId/featured',
  validateRequest({ params: schemas.productIdParamsSchema, body: schemas.featuredProductSchema }),
  controller.setFeaturedProduct,
);
router.patch(
  '/:productId/review',
  validateRequest({ params: schemas.productIdParamsSchema, body: schemas.reviewProductSchema }),
  controller.reviewProduct,
);

module.exports = router;
