const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const audience = z.enum(['MEN', 'WOMEN', 'KIDS']);
const size = z.enum(['S', 'M', 'L', 'XL', 'XXL', 'ONE_SIZE', '2Y', '4Y', '6Y', '8Y', '10Y', '12Y', '14Y']);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use an ISO 4217 currency code');
const imageSchema = z.object({
  url: z.string().trim().url().max(2048).refine((value) => {
    try { return new URL(value).protocol === 'https:'; } catch (error) { return false; }
  }, 'Image URL must use HTTPS'),
  publicId: z.string().trim().max(255).optional().default(''),
  altText: z.string().trim().max(200).optional().default(''),
  width: z.number().int().positive().max(20000).nullable().optional(),
  height: z.number().int().positive().max(20000).nullable().optional(),
  format: z.string().trim().toLowerCase().max(20).optional().default(''),
  position: z.number().int().min(0).max(11).optional(),
}).strict();

const variantSchema = z.object({
  sku: z.string().trim().toUpperCase().min(2).max(64).regex(/^[A-Z0-9_-]+$/),
  size,
  color: z.string().trim().min(1).max(50),
  stock: z.number().int().min(0).max(10000000),
  priceMinorUnits: z.number().int().min(1).max(10000000000),
  discountPriceMinorUnits: z.number().int().min(1).max(10000000000).nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
}).strict().refine((variant) => variant.discountPriceMinorUnits == null || variant.discountPriceMinorUnits < variant.priceMinorUnits, {
  path: ['discountPriceMinorUnits'],
  message: 'Discount price must be lower than the regular price.',
});

const productFields = {
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().min(10).max(10000),
  audience,
  category: objectId,
  subcategory: objectId,
  brand: z.string().trim().max(100).optional().default(''),
  images: z.array(imageSchema).min(1).max(12),
  variants: z.array(variantSchema).min(1).max(100),
  currency,
};

function uniqueVariants(product) {
  const skus = product.variants.map((variant) => variant.sku.toUpperCase());
  const activeVariants = product.variants.filter((variant) => variant.isActive !== false);
  const combinations = activeVariants.map((variant) => `${variant.size}:${variant.color.trim().toLowerCase()}`);
  return new Set(skus).size === skus.length && new Set(combinations).size === combinations.length;
}

const createProductSchema = z.object(productFields).strict().refine(uniqueVariants, {
  path: ['variants'],
  message: 'Variant SKUs and size/color combinations must be unique within the product.',
}).refine((product) => new Set(product.images.map((image, index) => image.position ?? index)).size === product.images.length, {
  path: ['images'],
  message: 'Image positions must be unique.',
});

const updateProductSchema = z.object({
  name: productFields.name.optional(),
  description: productFields.description.optional(),
  audience: productFields.audience.optional(),
  category: productFields.category.optional(),
  subcategory: productFields.subcategory.optional(),
  brand: z.string().trim().max(100).optional(),
  images: productFields.images.optional(),
  variants: productFields.variants.optional(),
  currency: productFields.currency.optional(),
  status: z.enum(['active', 'inactive']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one product field to update.',
}).refine((value) => !value.variants || uniqueVariants(value), {
  path: ['variants'],
  message: 'Variant SKUs and size/color combinations must be unique within the product.',
}).refine((value) => !value.images || new Set(value.images.map((image, index) => image.position ?? index)).size === value.images.length, {
  path: ['images'],
  message: 'Image positions must be unique.',
});

const paginationFields = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const priceFilters = {
  minPrice: z.coerce.number().int().min(1).optional(),
  maxPrice: z.coerce.number().int().min(1).optional(),
};
const categoryFilters = {
  audience: audience.optional(),
  category: objectId.optional(),
  subcategory: objectId.optional(),
};
const variantFilters = {
  size: size.optional(),
  color: z.string().trim().min(1).max(50).optional(),
  stock: z.enum(['in_stock', 'out_of_stock']).optional(),
};

function validPriceRange(query) {
  return query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice;
}

const publicListQuerySchema = z.object({
  ...paginationFields,
  ...categoryFilters,
  ...variantFilters,
  ...priceFilters,
  currency: currency.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  featured: z.enum(['true', 'false']).optional().transform((value) => value === undefined ? undefined : value === 'true'),
  sort: z.enum(['latest', 'oldest', 'price_asc', 'price_desc', 'popular', 'deals']).default('latest'),
}).strict().refine(validPriceRange, { path: ['maxPrice'], message: 'maxPrice must be greater than or equal to minPrice.' });

const categoriesQuerySchema = z.object({ audience: audience.optional() }).strict();

const sellerListQuerySchema = z.object({
  ...paginationFields,
  ...categoryFilters,
  ...variantFilters,
  ...priceFilters,
  currency: currency.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  approvalStatus: z.enum(['draft', 'pending_approval', 'approved', 'rejected', 'suspended']).optional(),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
  sort: z.enum(['latest', 'oldest', 'price_asc', 'price_desc', 'popular']).default('latest'),
}).strict().refine(validPriceRange, { path: ['maxPrice'], message: 'maxPrice must be greater than or equal to minPrice.' });

const adminQueueQuerySchema = z.object({
  page: paginationFields.page,
  limit: paginationFields.limit,
  audience: audience.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(['oldest', 'latest']).default('oldest'),
}).strict();

const productIdParamsSchema = z.object({ productId: objectId }).strict();
const productVariantParamsSchema = z.object({ productId: objectId, variantId: objectId }).strict();
const variantStockSchema = z.object({ stock: z.number().int().min(0).max(10000000) }).strict();
const productSlugParamsSchema = z.object({ slug: z.string().trim().min(1).max(220).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }).strict();
const reviewProductSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(500).optional().default(''),
}).strict().refine((value) => value.decision !== 'rejected' || value.reason.length > 0, {
  path: ['reason'],
  message: 'A rejection reason is required.',
});
const featuredProductSchema = z.object({ isFeatured: z.boolean() }).strict();

module.exports = {
  createProductSchema,
  updateProductSchema,
  publicListQuerySchema,
  categoriesQuerySchema,
  sellerListQuerySchema,
  adminQueueQuerySchema,
  productIdParamsSchema,
  productVariantParamsSchema,
  variantStockSchema,
  productSlugParamsSchema,
  reviewProductSchema,
  featuredProductSchema,
};
