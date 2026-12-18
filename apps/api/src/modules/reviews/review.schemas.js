const { z } = require('zod');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const paging = { page: z.coerce.number().int().min(1).max(100000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };
const productParamsSchema = z.object({ productId: objectId }).strict();
const reviewParamsSchema = z.object({ reviewId: objectId }).strict();
const createReviewSchema = z.object({
  productId: objectId,
  orderId: objectId,
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(''),
  body: z.string().trim().min(5).max(3000),
}).strict();
const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(5).max(3000).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'Provide a rating or review field to update.' });
const listQuerySchema = z.object({ ...paging, sort: z.enum(['latest', 'oldest', 'highest_rating', 'lowest_rating']).default('latest') }).strict();
module.exports = { productParamsSchema, reviewParamsSchema, createReviewSchema, updateReviewSchema, listQuerySchema };
