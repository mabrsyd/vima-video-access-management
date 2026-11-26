import { Request, Response, NextFunction } from 'express';
import { RequestsService } from './requests.service';
import {
  approveRequestSchema,
  createRequestSchema,
  rejectRequestSchema,
  requestQuerySchema
} from './requests.schema';

export class RequestsController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = requestQuerySchema.parse(req.query);
      const result = await RequestsService.listRequests(query, req.user!);
      return res.status(200).json({
        data: result.requests,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createRequestSchema.parse(req.body);
      const request = await RequestsService.createRequest(validated, req.user!.id);
      return res.status(201).json({
        data: request
      });
    } catch (error) {
      next(error);
    }
  }

  static async approve(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const validated = approveRequestSchema.parse(req.body);
      const result = await RequestsService.approveRequest(id, validated, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async reject(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const validated = rejectRequestSchema.parse(req.body);
      const result = await RequestsService.rejectRequest(id, validated, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const result = await RequestsService.cancelRequest(id, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}
