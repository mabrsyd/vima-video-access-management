import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { env } from '../config/env';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300, // 300 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Terlalu banyak permintaan. Silakan coba lagi sebentar.'
    }
  }
});

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Max 10 login attempts per 15 minutes per IP + email
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const email =
      typeof req.body?.email === 'string' && req.body.email.trim().length > 0
        ? req.body.email.toLowerCase().trim()
        : 'anonymous';
    return `${ip}:${email}`;
  },
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.'
    }
  }
});
