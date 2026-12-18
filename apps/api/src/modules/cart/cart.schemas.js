const { z } = require('zod');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const itemParamsSchema = z.object({ productId: objectId, variantId: objectId }).strict();
const addItemSchema = z.object({ productId: objectId, variantId: objectId, quantity: z.number().int().min(1).max(99).default(1) }).strict();
const quantitySchema = z.object({ quantity: z.number().int().min(1).max(99) }).strict();
module.exports = { itemParamsSchema, addItemSchema, quantitySchema };
