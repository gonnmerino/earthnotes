import { z } from 'zod';


export const createNoteSchema = z.object({
  title: z.string().max(200).default(''),
  content: z.string().default(''),
  is_pinned: z.boolean().default(false),
});

export const updateNoteSchema = z.object({
  title: z.string().max(200).optional(),
  content: z.string().optional(),
  description: z.string().max(300).optional(),
  is_pinned: z.boolean().optional(),
});

export const updateContentSchema = z.object({
  content: z.string(),
});

export const homeOrderSchema = z.object({
  ids: z.array(z.string().max(100)).max(5000),
  sizes: z.record(z.string().max(100), z.enum(['1x1', '2x1', '1x2', '2x2'])).optional(),
});
