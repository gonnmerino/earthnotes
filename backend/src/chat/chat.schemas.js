import { z } from 'zod';

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  language: z.enum(['es', 'en', 'it', 'ja']).optional(),
});

export const undoRequestSchema = z.object({
  type: z.enum(['note', 'calendar']).default('note'),
  note_id: z.string().min(1).optional(),
  batch_id: z.string().min(1),
  created: z.boolean().default(false),
});
