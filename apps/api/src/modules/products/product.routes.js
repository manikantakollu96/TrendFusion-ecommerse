const express = require('express');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./product.schemas');
const controller = require('./product.controller');

const router = express.Router();

router.get('/categories', validateRequest({ query: schemas.categoriesQuerySchema }), controller.listCategories);
router.get('/', validateRequest({ query: schemas.publicListQuerySchema }), controller.listPublicProducts);
router.get('/:slug', validateRequest({ params: schemas.productSlugParamsSchema }), controller.getPublicProduct);

module.exports = router;
