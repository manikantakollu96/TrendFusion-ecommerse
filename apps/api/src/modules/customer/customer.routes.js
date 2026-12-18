const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./customer.schemas');
const controller = require('./customer.controller');

const router = express.Router();
router.use(authenticate, requireRole('USER'));
router.get('/profile', controller.getProfile);
router.patch('/profile', validateRequest({ body: schemas.profileSchema }), controller.updateProfile);
router.patch('/profile/mobile', validateRequest({ body: schemas.mobileSchema }), controller.updateMobile);
router.get('/addresses', controller.listAddresses);
router.post('/addresses', validateRequest({ body: schemas.createAddressSchema }), controller.addAddress);
router.patch('/addresses/:addressId', validateRequest({ params: schemas.addressParamsSchema, body: schemas.updateAddressSchema }), controller.updateAddress);
router.delete('/addresses/:addressId', validateRequest({ params: schemas.addressParamsSchema }), controller.deleteAddress);
router.patch('/addresses/:addressId/default', validateRequest({ params: schemas.addressParamsSchema }), controller.setDefaultAddress);
module.exports = router;
