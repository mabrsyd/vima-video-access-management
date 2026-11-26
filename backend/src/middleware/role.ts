import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { ForbiddenError } from '../lib/errors';

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new ForbiddenError('Akses ditolak: pengguna belum diautentikasi'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          'Anda tidak memiliki hak akses yang cukup untuk melakukan tindakan ini.'
        )
      );
    }

    next();
  };
}
