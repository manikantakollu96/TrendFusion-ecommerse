const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { requireResourceOwnership } = require('../../middleware/resource-ownership');
const { validateRequest } = require('../../middleware/validate-request');
const service = require('./seller.service');
const schemas = require('./seller.schemas');
const controller = require('./seller.controller');

const router = express.Router();

const requireOwnSellerProfile = requireResourceOwnership({
  loadResource: (req) => service.loadOwnProfile(req.auth.userId),
  getOwnerId: (profile) => profile.user,
  assignTo: 'sellerProfile',
});

router.use(authenticate, requireRole('SELLER'), requireOwnSellerProfile);

router.get('/dashboard/summary', controller.dashboardSummary);
router.get('/profile', controller.getProfile);
router.patch('/profile', validateRequest({ body: schemas.profileUpdateSchema }), controller.updateProfile);
router.patch('/profile/logo', validateRequest({ body: schemas.logoUpdateSchema }), controller.updateShopLogo);
router.post('/uploads/cloudinary-signature', controller.createProductUploadSignature);

module.exports = router;
