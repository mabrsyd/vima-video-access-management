import { Request, Response, NextFunction } from 'express';
import { StreamService } from './stream.service';

export class StreamController {
  static async stream(req: Request, res: Response, next: NextFunction) {
    try {
      const videoId = Number(req.params.videoId);
      const range = req.headers.range;
      const ip = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await StreamService.streamVideo(videoId, req.user!, range, ip, userAgent, res);
    } catch (error) {
      next(error);
    }
  }
}
