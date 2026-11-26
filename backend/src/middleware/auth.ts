import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    let token = req.cookies?.token;

    // Fallback to Bearer token in header if cookie is absent
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      throw new UnauthorizedError('Sesi autentikasi tidak ditemukan. Silakan login.');
    }

    let payload: any;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch (jwtErr) {
      throw new UnauthorizedError('Token tidak valid atau telah kedaluwarsa.');
    }

    // Verify user still exists, is active and not soft-deleted
    const user = await prisma.user.findFirst({
      where: {
        id: BigInt(payload.id),
        deleted_at: null
      }
    });

    if (!user) {
      throw new UnauthorizedError('Pengguna tidak ditemukan.');
    }

    if (!user.is_active) {
      throw new UnauthorizedError('Akun Anda telah dinonaktifkan.');
    }

    req.user = {
      id: Number(user.id),
      email: user.email,
      name: user.name,
      role: user.role
    };

    next();
  } catch (error) {
    next(error);
  }
}
