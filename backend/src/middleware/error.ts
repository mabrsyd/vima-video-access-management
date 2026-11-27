import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { env } from '../config/env';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) {
  // If headers already sent (e.g. streaming started), delegate to default express error handler
  if (res.headersSent) {
    return next(err);
  }

  // 1. AppError (Custom operational error)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details
      }
    });
  }

  // 2. Zod Validation Error
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message
    }));

    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validasi input gagal',
        details
      }
    });
  }

  // 3. Multer Errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: `Ukuran file melebihi batas maksimum (${env.MAX_UPLOAD_MB} MB)`
        }
      });
    }
    return res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message: err.message
      }
    });
  }

  // 4. Prisma Known Request Errors (avoid leaking raw DB errors)
  if (err.code === 'P2002') {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'Data yang sama sudah ada di dalam sistem.'
      }
    });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Data yang diminta tidak ditemukan.'
      }
    });
  }

  // 5. Unexpected server error
  logger.error({ err, path: req.path, method: req.method }, 'Unhandled Exception');

  const message =
    env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal pada server'
      : err.message || 'Terjadi kesalahan internal pada server';

  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message
    }
  });
}
