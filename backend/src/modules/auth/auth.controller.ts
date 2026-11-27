import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { loginSchema } from './auth.schema';
import { env } from '../../config/env';

function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {})
  };
}

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = loginSchema.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = await AuthService.login(validated, ip, userAgent);

      // Token is delivered strictly via httpOnly cookie (never in JSON body)
      res.cookie('token', result.token, getAuthCookieOptions());

      return res.status(200).json({
        data: {
          user: result.user
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
      res.clearCookie('token', clearOptions);

      return res.status(200).json({
        data: {
          message: 'Berhasil keluar (logout)'
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AuthService.getProfile(req.user!.id);
      return res.status(200).json({
        data: { user }
      });
    } catch (error) {
      next(error);
    }
  }
}
