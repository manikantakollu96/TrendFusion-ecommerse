const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./wishlist.schemas');
const controller = require('./wishlist.controller');

const router = express.Router();
router.use(authenticate, requireRole('USER'));
router.get('/', validateRequest({ query: schemas.listQuerySchema }), controller.getWishlist);
router.post('/products/:productId', validateRequest({ params: schemas.productParamsSchema }), controller.addProduct);
router.delete('/products/:productId', validateRequest({ params: schemas.productParamsSchema }), controller.removeProduct);
module.exports = router;
