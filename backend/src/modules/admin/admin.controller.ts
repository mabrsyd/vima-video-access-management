import { Request, Response, NextFunction } from 'express';
import { AdminService } from './admin.service';

export class AdminController {
  static async getStats(req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await AdminService.getDashboardStats();
      return res.status(200).json({
        data: stats
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const action = req.query.action as string | undefined;

      const result = await AdminService.listAuditLogs(page, limit, action);
      return res.status(200).json({
        data: result.logs,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async getWatchLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const event = req.query.event as 'start' | 'denied' | undefined;

      const result = await AdminService.listWatchLogs(page, limit, event);
      return res.status(200).json({
        data: result.logs,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }
}
