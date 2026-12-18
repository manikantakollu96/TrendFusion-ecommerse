const { z } = require('zod');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const productParamsSchema = z.object({ productId: objectId }).strict();
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();
module.exports = { productParamsSchema, listQuerySchema };
