const { z } = require('zod');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid object ID');
const notificationParamsSchema = z.object({ notificationId: objectId }).strict();
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['all', 'read', 'unread']).default('all'),
}).strict();
module.exports = { notificationParamsSchema, listQuerySchema };
