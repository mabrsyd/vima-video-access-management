import { prisma } from '../../lib/prisma';
import { ConflictError, NotFoundError } from '../../lib/errors';
import { ExtendGrantInput, GrantQueryInput } from './grants.schema';

export class GrantsService {
  static async listGrants(query: GrantQueryInput) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;
    const now = new Date();

    const where: any = {};

    if (query.status === 'active') {
      where.starts_at = { lte: now };
      where.expires_at = { gt: now };
      where.revoked_at = null;
    } else if (query.status === 'expired') {
      where.expires_at = { lte: now };
      where.revoked_at = null;
    } else if (query.status === 'revoked') {
      where.revoked_at = { not: null };
    }

    const [total, rawGrants] = await Promise.all([
      prisma.accessGrant.count({ where }),
      prisma.accessGrant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, email: true, is_active: true }
          },
          video: {
            select: { id: true, title: true, status: true, duration_sec: true }
          },
          creator: {
            select: { id: true, name: true, email: true }
          },
          revoker: {
            select: { id: true, name: true, email: true }
          }
        }
      })
    ]);

    // Format grant status and remaining time
    const grants = rawGrants.map((g) => {
      let currentStatus = 'active';
      let remainingSeconds = 0;

      if (g.revoked_at) {
        currentStatus = 'revoked';
      } else if (g.expires_at <= now) {
        currentStatus = 'expired';
      } else {
        remainingSeconds = Math.max(0, Math.floor((g.expires_at.getTime() - now.getTime()) / 1000));
      }

      return {
        ...g,
        status: currentStatus,
        remaining_seconds: remainingSeconds
      };
    });

    return {
      grants,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async listMyGrants(userId: number, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;
    const now = new Date();

    const where = {
      user_id: BigInt(userId)
    };

    const [total, rawGrants] = await Promise.all([
      prisma.accessGrant.count({ where }),
      prisma.accessGrant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          video: {
            select: { id: true, title: true, status: true, duration_sec: true }
          }
        }
      })
    ]);

    const grants = rawGrants.map((g) => {
      let currentStatus = 'active';
      let remainingSeconds = 0;

      if (g.revoked_at) {
        currentStatus = 'revoked';
      } else if (g.expires_at <= now) {
        currentStatus = 'expired';
      } else {
        remainingSeconds = Math.max(0, Math.floor((g.expires_at.getTime() - now.getTime()) / 1000));
      }

      return {
        ...g,
        status: currentStatus,
        remaining_seconds: remainingSeconds
      };
    });

    return {
      grants,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async revokeGrant(id: number, adminId: number) {
    const grant = await prisma.accessGrant.findUnique({
      where: { id: BigInt(id) },
      include: { user: true, video: true }
    });

    if (!grant) {
      throw new NotFoundError('Grant akses tidak ditemukan.');
    }

    if (grant.revoked_at) {
      throw new ConflictError('Akses ini sudah dicabut sebelumnya.');
    }

    const now = new Date();
    const updated = await prisma.accessGrant.update({
      where: { id: BigInt(id) },
      data: {
        revoked_at: now,
        revoked_by: BigInt(adminId)
      }
    });

    // Record audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(adminId),
        action: 'grant.revoke',
        entity_type: 'access_grant',
        entity_id: BigInt(id),
        meta: {
          user_id: Number(grant.user_id),
          video_id: Number(grant.video_id),
          revoked_at: now
        }
      }
    });

    return updated;
  }

  static async extendGrant(id: number, input: ExtendGrantInput, adminId: number) {
    const grant = await prisma.accessGrant.findUnique({
      where: { id: BigInt(id) },
      include: { user: true, video: true }
    });

    if (!grant) {
      throw new NotFoundError('Grant akses tidak ditemukan.');
    }

    if (grant.revoked_at) {
      throw new ConflictError('Akses yang telah dicabut tidak dapat diperpanjang.');
    }

    const now = new Date();
    // Base time: if already expired, extend from now; if still active, extend from current expires_at
    const baseTime = grant.expires_at > now ? grant.expires_at : now;
    const newExpiresAt = new Date(baseTime.getTime() + input.duration_minutes * 60 * 1000);

    const updated = await prisma.accessGrant.update({
      where: { id: BigInt(id) },
      data: {
        expires_at: newExpiresAt
      }
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(adminId),
        action: 'grant.extend',
        entity_type: 'access_grant',
        entity_id: BigInt(id),
        meta: {
          added_minutes: input.duration_minutes,
          previous_expires_at: grant.expires_at,
          new_expires_at: newExpiresAt
        }
      }
    });

    return updated;
  }
}
