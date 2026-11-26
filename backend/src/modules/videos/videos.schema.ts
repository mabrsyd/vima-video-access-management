import { z } from 'zod';

export const createVideoSchema = z.object({
  title: z.string().min(2, 'Judul minimal 2 karakter').max(150, 'Judul maksimal 150 karakter'),
  description: z.string().max(2000).optional(),
  status: z.enum(['draft', 'published']).default('published')
});

export const updateVideoSchema = z.object({
  title: z.string().min(2).max(150).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['draft', 'published']).optional()
});

export const videoQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(['draft', 'published']).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10)
});

export type CreateVideoInput = z.infer<typeof createVideoSchema>;
export type UpdateVideoInput = z.infer<typeof updateVideoSchema>;
export type VideoQueryInput = z.infer<typeof videoQuerySchema>;
