import { z } from 'zod';

export const unsplashImportSchema = z.object({
  photo_id: z.string().regex(/^[\w-]{5,40}$/),
});

export const setCoverSchema = z.object({
  image_id: z.string().min(1),
});
