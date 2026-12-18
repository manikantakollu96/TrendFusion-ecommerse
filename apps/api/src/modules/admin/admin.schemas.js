const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const page = z.coerce.number().int().min(1).max(100000).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(20);
const queryText = z.string().trim().min(1).max(100).optional();
const reason = z.string().trim().min(3).max(500);
const statusQuery = z.enum(['pending', 'pending_reapproval', 'approved', 'rejected', 'suspended']).optional();
const date = z.coerce.date();

const sellerListQuerySchema = z.object({ page, limit, q: queryText, status: statusQuery, sort: z.enum(['latest', 'oldest']).default('latest') }).strict();
const userListQuerySchema = z.object({
  page,
  limit,
  q: queryText,
  status: z.enum(['active', 'disabled']).optional(),
  sort: z.enum(['latest', 'oldest']).default('latest'),
}).strict();

const bannerListQuerySchema = z.object({
  page,
  limit,
  q: queryText,
  placement: z.enum(['home_hero', 'home_secondary', 'category']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  sort: z.enum(['display_order', 'latest', 'oldest']).default('display_order'),
}).strict();

const couponListQuerySchema = z.object({
  page,
  limit,
  q: queryText,
  status: z.enum(['active', 'inactive', 'scheduled', 'expired']).optional(),
  discountType: z.enum(['percent', 'fixed']).optional(),
  sort: z.enum(['latest', 'oldest', 'expires_soon']).default('latest'),
}).strict();

const sellerIdParamsSchema = z.object({ sellerProfileId: objectId }).strict();
const userIdParamsSchema = z.object({ userId: objectId }).strict();
const bannerIdParamsSchema = z.object({ bannerId: objectId }).strict();
const couponIdParamsSchema = z.object({ couponId: objectId }).strict();
const productIdParamsSchema = z.object({ productId: objectId }).strict();
const adminProductListQuerySchema = z.object({
  page, limit, q: queryText,
  status: z.enum(['draft', 'pending_approval', 'approved', 'rejected', 'suspended']).optional(),
  sort: z.enum(['latest', 'oldest']).default('latest'),
}).strict();
const removeProductSchema = z.object({ reason }).strict();

const approveSellerSchema = z.object({ reason: z.string().trim().max(500).optional().default('') }).strict();
const rejectSellerSchema = z.object({ reason }).strict();
const suspendSellerSchema = z.object({ reason }).strict();
const reactivateSellerSchema = z.object({ reason: z.string().trim().max(500).optional().default('') }).strict();
const disableUserSchema = z.object({ reason }).strict();
const enableUserSchema = z.object({ reason: z.string().trim().max(300).optional().default('') }).strict();

function httpsUrl(value) {
  try { return new URL(value).protocol === 'https:'; } catch (error) { return false; }
}

const redirectUrl = z.union([
  z.literal(''),
  z.string().trim().max(2048).refine((value) => {
    if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return true;
    return httpsUrl(value);
  }, 'Redirect must be an HTTPS URL or an internal path.'),
]);

const bannerFields = {
  title: z.string().trim().min(2).max(120),
  imageUrl: z.string().trim().url().max(2048).refine(httpsUrl, 'Image URL must use HTTPS.'),
  redirectUrl,
  placement: z.enum(['home_hero', 'home_secondary', 'category']),
  category: objectId.nullable().optional(),
  startsAt: date,
  endsAt: date,
  displayOrder: z.number().int().min(0).max(100000),
  isActive: z.boolean().optional().default(true),
};

function validBannerDates(value) {
  return value.startsAt === undefined || value.endsAt === undefined || value.endsAt > value.startsAt;
}

function validBannerCategory(value) {
  return value.placement !== 'category' || value.category !== undefined && value.category !== null;
}

const createBannerSchema = z.object(bannerFields).strict()
  .refine(validBannerDates, { path: ['endsAt'], message: 'End time must be later than start time.' })
  .refine(validBannerCategory, { path: ['category'], message: 'Category placement requires a category.' });

const updateBannerSchema = z.object({
  title: bannerFields.title.optional(),
  imageUrl: bannerFields.imageUrl.optional(),
  redirectUrl: bannerFields.redirectUrl.optional(),
  placement: bannerFields.placement.optional(),
  category: bannerFields.category,
  startsAt: bannerFields.startsAt.optional(),
  endsAt: bannerFields.endsAt.optional(),
  displayOrder: bannerFields.displayOrder.optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one banner field to update.' })
  .refine(validBannerDates, { path: ['endsAt'], message: 'End time must be later than start time.' })
  .refine(validBannerCategory, { path: ['category'], message: 'Category placement requires a category.' });

const couponFields = {
  code: z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9_-]+$/),
  description: z.string().trim().max(300).optional().default(''),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.number().int().min(1).max(100000000000),
  minimumOrderMinorUnits: z.number().int().min(0).max(100000000000).optional().default(0),
  maximumDiscountMinorUnits: z.number().int().min(0).max(100000000000).nullable().optional().default(null),
  usageLimit: z.number().int().min(1).nullable().optional().default(null),
  startsAt: date,
  expiresAt: date,
};

function validateCoupon(value, context) {
  if (value.expiresAt !== undefined && value.startsAt !== undefined && value.expiresAt <= value.startsAt) {
    context.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Expiry must be later than start time.' });
  }
  if (value.discountType === 'percent' && value.discountValue > 10000) {
    context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Percentage discounts use basis points and cannot exceed 10000.' });
  }
}

const createCouponSchema = z.object(couponFields).strict().superRefine(validateCoupon);
const updateCouponSchema = z.object({
  code: couponFields.code.optional(),
  description: z.string().trim().max(300).optional(),
  currency: couponFields.currency.optional(),
  discountType: couponFields.discountType.optional(),
  discountValue: couponFields.discountValue.optional(),
  minimumOrderMinorUnits: z.number().int().min(0).max(100000000000).optional(),
  maximumDiscountMinorUnits: z.number().int().min(0).max(100000000000).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  startsAt: couponFields.startsAt.optional(),
  expiresAt: couponFields.expiresAt.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one coupon field to update.' }).superRefine(validateCoupon);

module.exports = {
  sellerListQuerySchema,
  userListQuerySchema,
  bannerListQuerySchema,
  couponListQuerySchema,
  sellerIdParamsSchema,
  userIdParamsSchema,
  bannerIdParamsSchema,
  couponIdParamsSchema,
  productIdParamsSchema,
  adminProductListQuerySchema,
  removeProductSchema,
  approveSellerSchema,
  rejectSellerSchema,
  suspendSellerSchema,
  reactivateSellerSchema,
  disableUserSchema,
  enableUserSchema,
  createBannerSchema,
  updateBannerSchema,
  createCouponSchema,
  updateCouponSchema,
};
