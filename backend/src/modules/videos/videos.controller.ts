import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { VideosService } from './videos.service';
import { createVideoSchema, updateVideoSchema, videoQuerySchema } from './videos.schema';
import { env } from '../../config/env';

export class VideosController {
  static async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = videoQuerySchema.parse(req.query);
      const result = await VideosService.listVideos(query, req.user!);
      return res.status(200).json({
        data: result.videos,
        meta: {
          ...result.meta,
          max_upload_mb: env.MAX_UPLOAD_MB
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const video = await VideosService.getVideoById(id, req.user!);
      return res.status(200).json({
        data: video
      });
    } catch (error) {
      next(error);
    }
  }

  static async thumbnail(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const thumbPath = await VideosService.getVideoThumbnailPath(id, req.user!);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'private, no-cache');
      return res.sendFile(path.resolve(thumbPath));
    } catch (error) {
      next(error);
    }
  }

  static async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = createVideoSchema.parse(req.body);
      const video = await VideosService.createVideo(validated, req.file, req.user!.id);
      return res.status(201).json({
        data: video
      });
    } catch (error) {
      next(error);
    }
  }

  static async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const validated = updateVideoSchema.parse(req.body);
      const video = await VideosService.updateVideo(id, validated, req.file, req.user!.id);
      return res.status(200).json({
        data: video
      });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const result = await VideosService.deleteVideo(id, req.user!.id);
      return res.status(200).json({
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}
