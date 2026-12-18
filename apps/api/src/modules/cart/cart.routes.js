const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./cart.schemas');
const controller = require('./cart.controller');

const router = express.Router();
router.use(authenticate, requireRole('USER'));
router.get('/', controller.getCart);
router.post('/items', validateRequest({ body: schemas.addItemSchema }), controller.addItem);
router.patch('/items/:productId/:variantId', validateRequest({ params: schemas.itemParamsSchema, body: schemas.quantitySchema }), controller.updateItem);
router.delete('/items/:productId/:variantId', validateRequest({ params: schemas.itemParamsSchema }), controller.removeItem);
router.delete('/', controller.clearCart);
module.exports = router;
