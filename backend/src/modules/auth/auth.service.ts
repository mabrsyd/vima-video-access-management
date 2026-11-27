import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../lib/errors';
import { LoginInput } from './auth.schema';

export class AuthService {
  static async login(input: LoginInput, ip?: string, userAgent?: string) {
    const user = await prisma.user.findFirst({
      where: {
        email: input.email.toLowerCase().trim(),
        deleted_at: null
      }
    });

    if (!user) {
      throw new UnauthorizedError('Email atau password salah.');
    }

    if (!user.is_active) {
      throw new UnauthorizedError('Akun Anda dinonaktifkan. Silakan hubungi administrator.');
    }

    const isMatch = await bcrypt.compare(input.password, user.password_hash);
    if (!isMatch) {
      throw new UnauthorizedError('Email atau password salah.');
    }

    const token = jwt.sign(
      {
        id: Number(user.id),
        email: user.email,
        role: user.role
      },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']
      }
    );

    // Record audit log for login
    await prisma.auditLog.create({
      data: {
        actor_id: user.id,
        action: 'user.login',
        entity_type: 'user',
        entity_id: user.id,
        meta: { ip, userAgent }
      }
    });

    return {
      token,
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
        created_at: user.created_at
      }
    };
  }

  static async getProfile(userId: number) {
    const user = await prisma.user.findFirst({
      where: {
        id: BigInt(userId),
        deleted_at: null
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_active: true,
        created_at: true
      }
    });

    if (!user) {
      throw new UnauthorizedError('Pengguna tidak ditemukan.');
    }

    return user;
  }
}
