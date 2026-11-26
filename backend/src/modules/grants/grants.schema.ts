import { z } from 'zod';

export const extendGrantSchema = z.object({
  duration_minutes: z.coerce.number().min(1, 'Durasi perpanjangan minimal 1 menit').max(43200)
});

export const grantQuerySchema = z.object({
  status: z.enum(['active', 'expired', 'revoked']).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10)
});

export type ExtendGrantInput = z.infer<typeof extendGrantSchema>;
export type GrantQueryInput = z.infer<typeof grantQuerySchema>;
