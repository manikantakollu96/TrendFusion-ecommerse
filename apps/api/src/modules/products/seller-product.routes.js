const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireApprovedSeller, requireRole } = require('../../middleware/require-role');
const { requireResourceOwnership } = require('../../middleware/resource-ownership');
const { validateRequest } = require('../../middleware/validate-request');
const service = require('./product.service');
const schemas = require('./product.schemas');
const controller = require('./product.controller');

const router = express.Router();

router.use(authenticate, requireRole('SELLER'), requireApprovedSeller);

const requireOwnProduct = requireResourceOwnership({
  loadResource: (req) => service.loadOwnedProduct(req.validatedParams.productId, req.auth.sellerProfileId),
  getOwnerId: (product) => product.seller,
  getAuthenticatedOwnerId: (req) => req.auth.sellerProfileId,
  assignTo: 'ownedProduct',
  allowRoles: [],
});

router.post('/', validateRequest({ body: schemas.createProductSchema }), controller.createSellerProduct);
router.get('/', validateRequest({ query: schemas.sellerListQuerySchema }), controller.listSellerProducts);
router.get('/:productId', validateRequest({ params: schemas.productIdParamsSchema }), requireOwnProduct, controller.getSellerProduct);
router.patch(
  '/:productId',
  validateRequest({ params: schemas.productIdParamsSchema, body: schemas.updateProductSchema }),
  requireOwnProduct,
  controller.updateSellerProduct,
);
router.patch(
  '/:productId/variants/:variantId/stock',
  validateRequest({ params: schemas.productVariantParamsSchema, body: schemas.variantStockSchema }),
  requireOwnProduct,
  controller.updateVariantStock,
);
router.delete('/:productId', validateRequest({ params: schemas.productIdParamsSchema }), requireOwnProduct, controller.deleteSellerProduct);

module.exports = router;
