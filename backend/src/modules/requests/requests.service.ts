import { prisma } from '../../lib/prisma';
import { ConflictError, ForbiddenError, NotFoundError, BadRequestError } from '../../lib/errors';
import {
  ApproveRequestInput,
  CreateRequestInput,
  RejectRequestInput,
  RequestQueryInput
} from './requests.schema';

export class RequestsService {
  static async createRequest(input: CreateRequestInput, userId: number) {
    const now = new Date();

    // 1. Verify video exists, published, and not deleted
    const video = await prisma.video.findFirst({
      where: {
        id: BigInt(input.video_id),
        status: 'published',
        deleted_at: null
      }
    });

    if (!video) {
      throw new NotFoundError('Video tidak ditemukan atau tidak tersedia.');
    }

    // 2. Check if customer already has a pending request for this video
    const pendingRequest = await prisma.accessRequest.findFirst({
      where: {
        user_id: BigInt(userId),
        video_id: BigInt(input.video_id),
        status: 'pending'
      }
    });

    if (pendingRequest) {
      throw new ConflictError(
        'Anda sudah memiliki permintaan akses yang sedang menunggu persetujuan (pending) untuk video ini.'
      );
    }

    // 3. Check if customer already has an active grant for this video
    const activeGrant = await prisma.accessGrant.findFirst({
      where: {
        user_id: BigInt(userId),
        video_id: BigInt(input.video_id),
        starts_at: { lte: now },
        expires_at: { gt: now },
        revoked_at: null
      }
    });

    if (activeGrant) {
      throw new ConflictError(
        'Anda masih memiliki izin menonton aktif untuk video ini.'
      );
    }

    // 4. Create request
    const request = await prisma.accessRequest.create({
      data: {
        user_id: BigInt(userId),
        video_id: BigInt(input.video_id),
        status: 'pending',
        note: input.note?.trim() || null
      },
      include: {
        video: {
          select: { id: true, title: true }
        }
      }
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(userId),
        action: 'request.create',
        entity_type: 'access_request',
        entity_id: request.id,
        meta: { video_id: input.video_id, title: video.title }
      }
    });

    return request;
  }

  static async listRequests(query: RequestQueryInput, user: { id: number; role: string }) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (user.role === 'customer') {
      where.user_id = BigInt(user.id);
    }

    if (query.status) {
      where.status = query.status;
    }

    const [total, requests] = await Promise.all([
      prisma.accessRequest.count({ where }),
      prisma.accessRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, email: true }
          },
          video: {
            select: { id: true, title: true, status: true, duration_sec: true }
          },
          decider: {
            select: { id: true, name: true, email: true }
          },
          grant: {
            select: {
              id: true,
              starts_at: true,
              expires_at: true,
              revoked_at: true
            }
          }
        }
      })
    ]);

    return {
      requests,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async approveRequest(id: number, input: ApproveRequestInput, adminId: number) {
    const now = new Date();
    const startsAt = new Date(now.getTime() - 5000); // 5 seconds in the past for instant activation & fractional rounding tolerance
    let expiresAt: Date;

    if (input.duration_minutes) {
      expiresAt = new Date(now.getTime() + input.duration_minutes * 60 * 1000);
    } else if (input.expires_at) {
      expiresAt = new Date(input.expires_at);
      if (expiresAt.getTime() <= now.getTime()) {
        throw new BadRequestError('Waktu kedaluwarsa harus berada di masa depan.');
      }
      const maxExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
      if (expiresAt.getTime() > maxExpiry.getTime()) {
        throw new BadRequestError('Waktu kedaluwarsa maksimal 30 hari ke depan.');
      }
    } else {
      throw new BadRequestError('Durasi atau waktu kedaluwarsa harus ditentukan.');
    }

    // Atomic transaction with row locking
    const result = await prisma.$transaction(async (tx) => {
      // Find request and verify status is pending
      const req = await tx.accessRequest.findUnique({
        where: { id: BigInt(id) },
        include: { video: true, user: true }
      });

      if (!req) {
        throw new NotFoundError('Permintaan akses tidak ditemukan.');
      }

      if (req.status !== 'pending') {
        throw new ConflictError(
          `Permintaan ini tidak dapat disetujui karena statusnya sudah '${req.status}'.`
        );
      }

      // Atomic conditional update to prevent concurrent double-approve
      const updatedCount = await tx.accessRequest.updateMany({
        where: { id: BigInt(id), status: 'pending' },
        data: {
          status: 'approved',
          decided_by: BigInt(adminId),
          decided_at: now
        }
      });

      if (updatedCount.count === 0) {
        throw new ConflictError('Permintaan ini sudah diproses sebelumnya.');
      }

      const updatedReq = await tx.accessRequest.findUniqueOrThrow({
        where: { id: BigInt(id) }
      });

      // Create access grant
      const grant = await tx.accessGrant.create({
        data: {
          request_id: BigInt(id),
          user_id: req.user_id,
          video_id: req.video_id,
          starts_at: startsAt,
          expires_at: expiresAt,
          created_by: BigInt(adminId)
        }
      });

      // Record audit log
      await tx.auditLog.create({
        data: {
          actor_id: BigInt(adminId),
          action: 'request.approve',
          entity_type: 'access_request',
          entity_id: BigInt(id),
          meta: {
            user_id: Number(req.user_id),
            video_id: Number(req.video_id),
            grant_id: Number(grant.id),
            starts_at: startsAt,
            expires_at: expiresAt,
            duration_minutes: input.duration_minutes
          }
        }
      });

      return {
        request: updatedReq,
        grant
      };
    });

    return result;
  }

  static async rejectRequest(id: number, input: RejectRequestInput, adminId: number) {
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const req = await tx.accessRequest.findUnique({
        where: { id: BigInt(id) }
      });

      if (!req) {
        throw new NotFoundError('Permintaan akses tidak ditemukan.');
      }

      if (req.status !== 'pending') {
        throw new ConflictError(
          `Permintaan ini tidak dapat ditolak karena statusnya sudah '${req.status}'.`
        );
      }

      const updatedCount = await tx.accessRequest.updateMany({
        where: { id: BigInt(id), status: 'pending' },
        data: {
          status: 'rejected',
          admin_note: input.admin_note?.trim() || null,
          decided_by: BigInt(adminId),
          decided_at: now
        }
      });

      if (updatedCount.count === 0) {
        throw new ConflictError('Permintaan ini sudah diproses sebelumnya.');
      }

      const updated = await tx.accessRequest.findUniqueOrThrow({
        where: { id: BigInt(id) }
      });

      await tx.auditLog.create({
        data: {
          actor_id: BigInt(adminId),
          action: 'request.reject',
          entity_type: 'access_request',
          entity_id: BigInt(id),
          meta: { admin_note: input.admin_note }
        }
      });

      return updated;
    });

    return result;
  }

  static async cancelRequest(id: number, userId: number) {
    const req = await prisma.accessRequest.findUnique({
      where: { id: BigInt(id) }
    });

    if (!req) {
      throw new NotFoundError('Permintaan akses tidak ditemukan.');
    }

    if (Number(req.user_id) !== userId) {
      throw new ForbiddenError('Anda hanya dapat membatalkan permintaan milik Anda sendiri.');
    }

    if (req.status !== 'pending') {
      throw new ConflictError(
        `Permintaan tidak dapat dibatalkan karena statusnya sudah '${req.status}'.`
      );
    }

    const updated = await prisma.accessRequest.update({
      where: { id: BigInt(id) },
      data: {
        status: 'cancelled'
      }
    });

    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(userId),
        action: 'request.cancel',
        entity_type: 'access_request',
        entity_id: BigInt(id)
      }
    });

    return updated;
  }
}
