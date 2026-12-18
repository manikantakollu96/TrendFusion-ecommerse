const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./review.schemas');
const controller = require('./review.controller');

const router = express.Router();
router.get('/products/:productId', validateRequest({ params: schemas.productParamsSchema, query: schemas.listQuerySchema }), controller.listProductReviews);
router.use(authenticate, requireRole('USER'));
router.post('/', validateRequest({ body: schemas.createReviewSchema }), controller.createReview);
router.get('/mine', validateRequest({ query: schemas.listQuerySchema }), controller.listOwnReviews);
router.patch('/:reviewId', validateRequest({ params: schemas.reviewParamsSchema, body: schemas.updateReviewSchema }), controller.updateReview);
module.exports = router;
