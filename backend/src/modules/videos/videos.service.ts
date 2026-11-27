import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { prisma } from '../../lib/prisma';
import { BadRequestError, NotFoundError } from '../../lib/errors';
import { env } from '../../config/env';
import { validateVideoMagicBytes } from '../../middleware/upload';
import { CreateVideoInput, UpdateVideoInput, VideoQueryInput } from './videos.schema';

const execFileAsync = promisify(execFile);

export type AccessState = 'none' | 'pending' | 'active' | 'expired' | 'rejected';

export class VideosService {
  static async computeAccessState(userId: number, videoId: number) {
    const now = new Date();

    // 1. Check for active grant first
    const activeGrant = await prisma.accessGrant.findFirst({
      where: {
        user_id: BigInt(userId),
        video_id: BigInt(videoId),
        starts_at: { lte: now },
        expires_at: { gt: now },
        revoked_at: null
      },
      orderBy: { expires_at: 'desc' }
    });

    if (activeGrant) {
      const remainingSeconds = Math.max(
        0,
        Math.floor((activeGrant.expires_at.getTime() - now.getTime()) / 1000)
      );
      return {
        access_state: 'active' as AccessState,
        grant_id: Number(activeGrant.id),
        expires_at: activeGrant.expires_at,
        remaining_seconds: remainingSeconds
      };
    }

    // 2. Check for latest request
    const latestRequest = await prisma.accessRequest.findFirst({
      where: {
        user_id: BigInt(userId),
        video_id: BigInt(videoId)
      },
      orderBy: { created_at: 'desc' }
    });

    if (!latestRequest) {
      return { access_state: 'none' as AccessState };
    }

    if (latestRequest.status === 'pending') {
      return {
        access_state: 'pending' as AccessState,
        request_id: Number(latestRequest.id),
        request_created_at: latestRequest.created_at
      };
    }

    if (latestRequest.status === 'rejected') {
      return {
        access_state: 'rejected' as AccessState,
        request_id: Number(latestRequest.id),
        admin_note: latestRequest.admin_note
      };
    }

    // If approved but grant is expired or revoked
    const pastGrant = await prisma.accessGrant.findFirst({
      where: {
        request_id: latestRequest.id
      }
    });

    if (pastGrant) {
      return {
        access_state: 'expired' as AccessState,
        grant_id: Number(pastGrant.id),
        expires_at: pastGrant.expires_at,
        revoked_at: pastGrant.revoked_at
      };
    }

    return { access_state: 'none' as AccessState };
  }

  static async listVideos(query: VideoQueryInput, user: { id: number; role: string }) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: any = {
      deleted_at: null
    };

    if (user.role === 'customer') {
      where.status = 'published';
    } else if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { title: { contains: s } },
        { description: { contains: s } }
      ];
    }

    const [total, videos] = await Promise.all([
      prisma.video.count({ where }),
      prisma.video.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          creator: {
            select: { id: true, name: true, email: true }
          }
        }
      })
    ]);

    // For customers, attach access_state and strip internal file_name
    let formattedVideos: any[] = videos;
    if (user.role === 'customer') {
      formattedVideos = await Promise.all(
        videos.map(async (v) => {
          const access = await this.computeAccessState(user.id, Number(v.id));
          const { file_name: _hiddenFileName, ...publicVideo } = v;
          return {
            ...publicVideo,
            ...access
          };
        })
      );
    }

    return {
      videos: formattedVideos,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getVideoById(id: number, user: { id: number; role: string }) {
    const video = await prisma.video.findFirst({
      where: {
        id: BigInt(id),
        deleted_at: null,
        ...(user.role === 'customer' ? { status: 'published' } : {})
      },
      include: {
        creator: {
          select: { id: true, name: true, email: true }
        }
      }
    });

    if (!video) {
      throw new NotFoundError('Video tidak ditemukan.');
    }

    if (user.role === 'customer') {
      const access = await this.computeAccessState(user.id, Number(video.id));
      const { file_name: _hiddenFileName, ...publicVideo } = video;
      return {
        ...publicVideo,
        ...access
      };
    }

    return video;
  }

  static async createVideo(
    input: CreateVideoInput,
    file: Express.Multer.File | undefined,
    adminId: number
  ) {
    if (!file) {
      throw new BadRequestError('File video wajib diunggah (format MP4 atau WebM).');
    }

    const uploadedPath = path.join(env.UPLOAD_DIR, file.filename);
    try {
      validateVideoMagicBytes(uploadedPath, file.originalname);

      const video = await prisma.video.create({
        data: {
          title: input.title.trim(),
          description: input.description?.trim() || null,
          status: input.status,
          file_name: file.filename,
          original_name: file.originalname,
          mime_type: file.mimetype,
          size_bytes: BigInt(file.size),
          created_by: BigInt(adminId)
        }
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          actor_id: BigInt(adminId),
          action: 'video.create',
          entity_type: 'video',
          entity_id: video.id,
          meta: { title: video.title, size_bytes: file.size, file_name: file.filename }
        }
      });

      return video;
    } catch (err) {
      // Clean up uploaded file if database insert fails
      const filePath = path.join(env.UPLOAD_DIR, file.filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (_) {}
      }
      throw err;
    }
  }

  static async updateVideo(
    id: number,
    input: UpdateVideoInput,
    file: Express.Multer.File | undefined,
    adminId: number
  ) {
    const video = await prisma.video.findFirst({
      where: { id: BigInt(id), deleted_at: null }
    });

    if (!video) {
      if (file) {
        try {
          fs.unlinkSync(path.join(env.UPLOAD_DIR, file.filename));
        } catch (_) {}
      }
      throw new NotFoundError('Video tidak ditemukan.');
    }

    const updateData: any = {};
    if (input.title) updateData.title = input.title.trim();
    if (input.description !== undefined) updateData.description = input.description.trim() || null;
    if (input.status) updateData.status = input.status;

    let oldFileNameToRemove: string | null = null;
    if (file) {
      const newPath = path.join(env.UPLOAD_DIR, file.filename);
      try {
        validateVideoMagicBytes(newPath, file.originalname);
      } catch (err) {
        if (fs.existsSync(newPath)) {
          try {
            fs.unlinkSync(newPath);
          } catch (_) {}
        }
        throw err;
      }
      oldFileNameToRemove = video.file_name;
      updateData.file_name = file.filename;
      updateData.original_name = file.originalname;
      updateData.mime_type = file.mimetype;
      updateData.size_bytes = BigInt(file.size);
    }

    const updated = await prisma.video.update({
      where: { id: BigInt(id) },
      data: updateData
    });

    // Remove old file & cached thumbnail if replaced
    if (oldFileNameToRemove) {
      const oldPath = path.join(env.UPLOAD_DIR, oldFileNameToRemove);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (_) {}
      }
      const oldThumbPath = path.join(
        env.UPLOAD_DIR,
        'thumbnails',
        `${path.parse(oldFileNameToRemove).name}.jpg`
      );
      if (fs.existsSync(oldThumbPath)) {
        try {
          fs.unlinkSync(oldThumbPath);
        } catch (_) {}
      }
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(adminId),
        action: 'video.update',
        entity_type: 'video',
        entity_id: updated.id,
        meta: { changes: Object.keys(updateData) }
      }
    });

    return updated;
  }

  static async deleteVideo(id: number, adminId: number) {
    const video = await prisma.video.findFirst({
      where: { id: BigInt(id), deleted_at: null }
    });

    if (!video) {
      throw new NotFoundError('Video tidak ditemukan.');
    }

    // In transaction: soft-delete video and reject pending access requests
    await prisma.$transaction(async (tx) => {
      await tx.video.update({
        where: { id: BigInt(id) },
        data: { deleted_at: new Date() }
      });

      // Auto-reject any pending requests for this video
      await tx.accessRequest.updateMany({
        where: {
          video_id: BigInt(id),
          status: 'pending'
        },
        data: {
          status: 'rejected',
          admin_note: 'Video telah dihapus oleh sistem.',
          decided_by: BigInt(adminId),
          decided_at: new Date()
        }
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          actor_id: BigInt(adminId),
          action: 'video.delete',
          entity_type: 'video',
          entity_id: BigInt(id),
          meta: { title: video.title }
        }
      });
    });

    // Clean up physical video file & cached thumbnail from disk
    const videoFilePath = path.join(env.UPLOAD_DIR, video.file_name);
    if (fs.existsSync(videoFilePath)) {
      try {
        fs.unlinkSync(videoFilePath);
      } catch (_) {}
    }
    const thumbFilePath = path.join(
      env.UPLOAD_DIR,
      'thumbnails',
      `${path.parse(video.file_name).name}.jpg`
    );
    if (fs.existsSync(thumbFilePath)) {
      try {
        fs.unlinkSync(thumbFilePath);
      } catch (_) {}
    }

    return { message: 'Video berhasil dihapus.' };
  }

  static async getVideoThumbnailPath(
    id: number,
    user: { id: number; role: string }
  ): Promise<string> {
    const where: any = {
      id: BigInt(id),
      deleted_at: null
    };
    if (user.role === 'customer') {
      where.status = 'published';
    }

    const video = await prisma.video.findFirst({ where });
    if (!video) {
      throw new NotFoundError('Video tidak ditemukan.');
    }

    const videoPath = path.join(env.UPLOAD_DIR, video.file_name);
    if (!fs.existsSync(videoPath)) {
      throw new NotFoundError('File video tidak ditemukan.');
    }

    const thumbsDir = path.join(env.UPLOAD_DIR, 'thumbnails');
    if (!fs.existsSync(thumbsDir)) {
      fs.mkdirSync(thumbsDir, { recursive: true });
    }

    const thumbPath = path.join(thumbsDir, `${path.parse(video.file_name).name}.jpg`);

    // Serve cached thumbnail if it already exists and is non-empty
    if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
      return thumbPath;
    }

    // Try extracting a frame at 1s, then fallback to 0s for very short clips
    const seekPositions = ['00:00:01', '00:00:00'];
    for (const ss of seekPositions) {
      try {
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-ss',
            ss,
            '-i',
            videoPath,
            '-frames:v',
            '1',
            '-update',
            '1',
            '-vf',
            'scale=640:-1',
            '-q:v',
            '3',
            thumbPath
          ],
          { timeout: 15000 }
        );
        if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
          return thumbPath;
        }
      } catch (_) {
        // Continue to next fallback position
      }
    }

    throw new NotFoundError('Thumbnail tidak dapat diekstrak dari video ini.');
  }
}
