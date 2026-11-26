import { z } from 'zod';

export const createRequestSchema = z.object({
  video_id: z.coerce.number().positive('ID video tidak valid'),
  note: z.string().max(255, 'Catatan maksimal 255 karakter').optional()
});

export const approveRequestSchema = z.object({
  duration_minutes: z.coerce.number().min(1).max(43200).optional(), // up to 30 days (30 * 24 * 60)
  expires_at: z.string().datetime().optional()
}).refine(
  (data) => data.duration_minutes !== undefined || data.expires_at !== undefined,
  {
    message: 'Wajib memberikan durasi menit (duration_minutes) atau waktu kedaluwarsa (expires_at).'
  }
);

export const rejectRequestSchema = z.object({
  admin_note: z.string().max(255).optional()
});

export const requestQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10)
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ApproveRequestInput = z.infer<typeof approveRequestSchema>;
export type RejectRequestInput = z.infer<typeof rejectRequestSchema>;
export type RequestQueryInput = z.infer<typeof requestQuerySchema>;
