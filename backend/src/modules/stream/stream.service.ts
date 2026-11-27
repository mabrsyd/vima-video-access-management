import fs from 'fs';
import path from 'path';
import { Response } from 'express';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';
import { ForbiddenError, NotFoundError } from '../../lib/errors';
import { AuthUser } from '../../middleware/auth';

export class StreamService {
  static async streamVideo(
    videoId: number,
    user: AuthUser,
    rangeHeader: string | undefined,
    ip: string | undefined,
    userAgent: string | undefined,
    res: Response
  ) {
    const now = new Date();

    // 1. Verify Video Exists
    const video = await prisma.video.findFirst({
      where: {
        id: BigInt(videoId),
        deleted_at: null
      }
    });

    if (!video) {
      throw new NotFoundError('Video tidak ditemukan atau telah dihapus.');
    }

    // 2. Authorization Check
    let activeGrantId: bigint | null = null;

    if (user.role === 'customer') {
      if (video.status !== 'published') {
        // Log denied event
        await prisma.watchLog.create({
          data: {
            user_id: BigInt(user.id),
            video_id: BigInt(videoId),
            event: 'denied',
            ip: ip || null,
            user_agent: userAgent || null
          }
        });
        throw new ForbiddenError('Video ini belum dipublikasikan.', 'ACCESS_DENIED');
      }

      // Check active grant
      const grant = await prisma.accessGrant.findFirst({
        where: {
          user_id: BigInt(user.id),
          video_id: BigInt(videoId),
          starts_at: { lte: now },
          expires_at: { gt: now },
          revoked_at: null
        },
        orderBy: { expires_at: 'desc' }
      });

      if (!grant) {
        // Check if previously had a grant that expired or got revoked
        const pastGrant = await prisma.accessGrant.findFirst({
          where: {
            user_id: BigInt(user.id),
            video_id: BigInt(videoId)
          },
          orderBy: { expires_at: 'desc' }
        });

        // Record denied watch log
        await prisma.watchLog.create({
          data: {
            grant_id: pastGrant ? pastGrant.id : null,
            user_id: BigInt(user.id),
            video_id: BigInt(videoId),
            event: 'denied',
            ip: ip || null,
            user_agent: userAgent || null
          }
        });

        if (pastGrant) {
          if (pastGrant.revoked_at) {
            throw new ForbiddenError(
              'Akses menonton video ini telah dicabut oleh administrator.',
              'ACCESS_REVOKED'
            );
          }
          throw new ForbiddenError(
            'Masa izin menonton video ini telah berakhir. Silakan ajukan permohonan akses baru.',
            'ACCESS_EXPIRED'
          );
        }

        throw new ForbiddenError(
          'Anda belum memiliki izin menonton video ini. Silakan ajukan permohonan akses terlebih dahulu.',
          'ACCESS_DENIED'
        );
      }

      activeGrantId = grant.id;
    }

    // 3. Verify Video File on Disk
    const filePath = path.join(env.UPLOAD_DIR, video.file_name);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundError('File video fisik tidak ditemukan di penyimpanan server.');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const contentType = video.mime_type || 'video/mp4';

    // 4. Handle HTTP Range and Streaming
    const commonHeaders: Record<string, string> = {
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline'
    };

    if (rangeHeader) {
      // Range header format: bytes=start-end
      if (!rangeHeader.startsWith('bytes=')) {
        res.writeHead(416, {
          'Content-Range': `bytes */${fileSize}`,
          ...commonHeaders
        });
        return res.end();
      }
      const parts = rangeHeader.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      // Validate range (reject negative, NaN, out-of-bounds)
      if (
        isNaN(start) ||
        isNaN(end) ||
        start < 0 ||
        end < 0 ||
        start > end ||
        start >= fileSize ||
        end >= fileSize
      ) {
        res.writeHead(416, {
          'Content-Range': `bytes */${fileSize}`,
          ...commonHeaders
        });
        return res.end();
      }

      const chunkSize = end - start + 1;

      // Log 'start' event only on first chunk (start === 0)
      if (start === 0) {
        await prisma.watchLog.create({
          data: {
            grant_id: activeGrantId,
            user_id: BigInt(user.id),
            video_id: BigInt(videoId),
            event: 'start',
            ip: ip || null,
            user_agent: userAgent || null
          }
        });
      }

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Content-Length': chunkSize,
        ...commonHeaders
      });

      const videoStream = fs.createReadStream(filePath, { start, end });
      videoStream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).end();
        } else {
          res.end();
        }
      });
      res.on('close', () => {
        videoStream.destroy();
      });
      videoStream.pipe(res);
      return;
    }

    // Full video stream (no range requested)
    await prisma.watchLog.create({
      data: {
        grant_id: activeGrantId,
        user_id: BigInt(user.id),
        video_id: BigInt(videoId),
        event: 'start',
        ip: ip || null,
        user_agent: userAgent || null
      }
    });

    res.writeHead(200, {
      'Content-Length': fileSize,
      ...commonHeaders
    });

    const videoStream = fs.createReadStream(filePath);
    videoStream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end();
      } else {
        res.end();
      }
    });
    res.on('close', () => {
      videoStream.destroy();
    });
    videoStream.pipe(res);
  }
}
