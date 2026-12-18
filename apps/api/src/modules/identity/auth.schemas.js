const { z } = require('zod');

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12).max(128);
const otp = z.string().regex(/^\d{6}$/, 'OTP must be six digits');

const phone = z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid mobile number in international format');
const userRegisterSchema = z.object({ name: z.string().trim().min(2).max(120), email, phone, password }).strict();
const sellerStoreAddress = z.object({
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(1).max(20),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
}).strict();
const sellerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  phone,
  password,
  storeName: z.string().trim().min(2).max(100),
  gstNumber: z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN'),
  storeAddress: sellerStoreAddress,
  description: z.string().trim().max(2000).optional().default(''),
}).strict();
const verifyEmailSchema = z.object({ email, otp }).strict();
const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict();
const forgotPasswordSchema = z.object({ email }).strict();
const resetPasswordSchema = z.object({ email, otp, newPassword: password }).strict();

module.exports = {
  userRegisterSchema,
  sellerRegisterSchema,
  verifyEmailSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  phone,
};
