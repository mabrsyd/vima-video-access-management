import { Request, Response, NextFunction } from 'express';
import { GrantsService } from './grants.service';
import { extendGrantSchema, grantQuerySchema } from './grants.schema';

export class GrantsController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = grantQuerySchema.parse(req.query);
      const result = await GrantsService.listGrants(query);
      return res.status(200).json({
        data: result.grants,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async listMyGrants(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 10;
      const result = await GrantsService.listMyGrants(req.user!.id, page, limit);
      return res.status(200).json({
        data: result.grants,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async revoke(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const result = await GrantsService.revokeGrant(id, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async extend(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const validated = extendGrantSchema.parse(req.body);
      const result = await GrantsService.extendGrant(id, validated, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}
