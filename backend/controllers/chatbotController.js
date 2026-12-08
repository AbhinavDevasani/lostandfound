import { z } from 'zod';
import { generateChatbotReply } from '../services/chatbotService.js';

const chatRequestSchema = z.object({
  message: z
    .string({ required_error: 'Message is required' })
    .trim()
    .min(1, 'Please enter a message before sending.')
    .max(1000, 'Message is too long (maximum 1000 characters).'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

export const sendChatMessage = async (req, res, next) => {
  try {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.errors[0]?.message || 'Invalid chatbot message payload.',
      });
    }

    const { message, history } = parsed.data;
    const reply = await generateChatbotReply({ message, history });

    res.json({
      reply,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    next(error);
  }
};
