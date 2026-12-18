const express = require('express');
const { optionalAuthenticate } = require('../../middleware/authenticate');
const { validateRequest } = require('../../middleware/validate-request');
const {
  loginLimiter,
  registrationLimiter,
  otpLimiter,
  resetLimiter,
  refreshLimiter,
} = require('../../middleware/auth-rate-limit');
const schemas = require('./auth.schemas');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/user/register', registrationLimiter, validateRequest({ body: schemas.userRegisterSchema }), controller.registerUser);
router.post('/user/verify-email', otpLimiter, validateRequest({ body: schemas.verifyEmailSchema }), controller.verifyEmail);
router.post('/user/resend-verification', otpLimiter, validateRequest({ body: schemas.forgotPasswordSchema }), controller.resendVerification);
router.post('/user/login', loginLimiter, validateRequest({ body: schemas.loginSchema }), controller.loginUser);
router.post('/login', loginLimiter, validateRequest({ body: schemas.loginSchema }), controller.loginAny);
router.post('/user/forgot-password', resetLimiter, validateRequest({ body: schemas.forgotPasswordSchema }), controller.forgotPassword);
router.post('/user/reset-password', otpLimiter, validateRequest({ body: schemas.resetPasswordSchema }), controller.resetPassword);

router.post('/seller/register', registrationLimiter, validateRequest({ body: schemas.sellerRegisterSchema }), controller.registerSeller);
router.post('/seller/verify-email', otpLimiter, validateRequest({ body: schemas.verifyEmailSchema }), controller.verifyEmail);
router.post('/seller/resend-verification', otpLimiter, validateRequest({ body: schemas.forgotPasswordSchema }), controller.resendVerification);
router.post('/seller/login', loginLimiter, validateRequest({ body: schemas.loginSchema }), controller.loginSeller);

router.post('/admin/login', loginLimiter, validateRequest({ body: schemas.loginSchema }), controller.loginAdmin);
router.post('/refresh', refreshLimiter, controller.refresh);
router.post('/logout', controller.logout);
router.get('/me', optionalAuthenticate, controller.me);

module.exports = router;
