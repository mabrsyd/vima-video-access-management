import { prisma } from '../../lib/prisma';

export class AdminService {
  static async getDashboardStats() {
    const now = new Date();

    const [
      totalCustomers,
      totalVideos,
      totalPendingRequests,
      totalActiveGrants,
      recentRequests,
      recentWatchLogs
    ] = await Promise.all([
      prisma.user.count({
        where: { role: 'customer', deleted_at: null }
      }),
      prisma.video.count({
        where: { deleted_at: null }
      }),
      prisma.accessRequest.count({
        where: { status: 'pending' }
      }),
      prisma.accessGrant.count({
        where: {
          starts_at: { lte: now },
          expires_at: { gt: now },
          revoked_at: null
        }
      }),
      prisma.accessRequest.findMany({
        take: 5,
        orderBy: { created_at: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          video: { select: { id: true, title: true } }
        }
      }),
      prisma.watchLog.findMany({
        take: 5,
        orderBy: { created_at: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          video: { select: { id: true, title: true } }
        }
      })
    ]);

    return {
      totalCustomers,
      totalVideos,
      totalPendingRequests,
      totalActiveGrants,
      recentRequests,
      recentWatchLogs
    };
  }

  static async listAuditLogs(page: number = 1, limit: number = 20, action?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (action) where.action = { contains: action };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          actor: { select: { id: true, name: true, email: true, role: true } }
        }
      })
    ]);

    return {
      logs,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async listWatchLogs(page: number = 1, limit: number = 20, event?: 'start' | 'denied') {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (event) where.event = event;

    const [total, logs] = await Promise.all([
      prisma.watchLog.count({ where }),
      prisma.watchLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          video: { select: { id: true, title: true } },
          grant: { select: { id: true, starts_at: true, expires_at: true, revoked_at: true } }
        }
      })
    ]);

    return {
      logs,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }
}
