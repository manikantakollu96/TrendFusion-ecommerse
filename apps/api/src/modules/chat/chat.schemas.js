const { z } = require('zod');

const chatMessageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(1000),
  }).strict()).max(6).optional().default([]).superRefine((history, context) => {
    const totalCharacters = history.reduce((total, entry) => total + entry.content.length, 0);
    if (totalCharacters > 3000) {
      context.addIssue({ code: 'custom', message: 'Conversation context is too long.', path: [] });
    }
  }),
}).strict();

module.exports = { chatMessageSchema };
