import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../lib/errors';
import { CreateCustomerInput, CustomerQueryInput, UpdateCustomerInput } from './customers.schema';

export class CustomersService {
  static async listCustomers(query: CustomerQueryInput) {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const where: any = {
      role: 'customer',
      deleted_at: null
    };

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s } },
        { email: { contains: s } }
      ];
    }

    const [total, customers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          _count: {
            select: {
              access_requests: true,
              access_grants: true
            }
          }
        }
      })
    ]);

    return {
      customers,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getCustomerById(id: number) {
    const customer = await prisma.user.findFirst({
      where: {
        id: BigInt(id),
        role: 'customer',
        deleted_at: null
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_active: true,
        created_at: true,
        updated_at: true,
        access_requests: {
          orderBy: { created_at: 'desc' },
          take: 5,
          include: {
            video: {
              select: { id: true, title: true }
            }
          }
        },
        access_grants: {
          orderBy: { created_at: 'desc' },
          take: 5,
          include: {
            video: {
              select: { id: true, title: true }
            }
          }
        }
      }
    });

    if (!customer) {
      throw new NotFoundError('Customer tidak ditemukan');
    }

    return customer;
  }

  static async createCustomer(input: CreateCustomerInput, adminId: number) {
    const existing = await prisma.user.findFirst({
      where: {
        email: input.email.toLowerCase().trim()
      }
    });

    if (existing) {
      throw new ConflictError('Email sudah terdaftar dalam sistem.');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const customer = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email: input.email.toLowerCase().trim(),
        password_hash: passwordHash,
        role: 'customer',
        is_active: true
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_active: true,
        created_at: true
      }
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(adminId),
        action: 'customer.create',
        entity_type: 'user',
        entity_id: customer.id,
        meta: { email: customer.email, name: customer.name }
      }
    });

    return customer;
  }

  static async updateCustomer(id: number, input: UpdateCustomerInput, adminId: number) {
    const customer = await prisma.user.findFirst({
      where: { id: BigInt(id), role: 'customer', deleted_at: null }
    });

    if (!customer) {
      throw new NotFoundError('Customer tidak ditemukan');
    }

    if (input.email && input.email.toLowerCase().trim() !== customer.email) {
      const emailTaken = await prisma.user.findFirst({
        where: {
          email: input.email.toLowerCase().trim(),
          id: { not: BigInt(id) }
        }
      });
      if (emailTaken) {
        throw new ConflictError('Email sudah digunakan oleh pengguna lain.');
      }
    }

    const updateData: any = {};
    if (input.name) updateData.name = input.name.trim();
    if (input.email) updateData.email = input.email.toLowerCase().trim();
    if (input.is_active !== undefined) updateData.is_active = input.is_active;
    if (input.password && input.password.trim().length > 0) {
      updateData.password_hash = await bcrypt.hash(input.password, 12);
    }

    const updated = await prisma.user.update({
      where: { id: BigInt(id) },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_active: true,
        updated_at: true
      }
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actor_id: BigInt(adminId),
        action: 'customer.update',
        entity_type: 'user',
        entity_id: updated.id,
        meta: { changes: Object.keys(updateData) }
      }
    });

    return updated;
  }

  static async deleteCustomer(id: number, adminId: number) {
    if (id === adminId) {
      throw new BadRequestError('Administrator tidak dapat menghapus akunnya sendiri.');
    }

    const customer = await prisma.user.findFirst({
      where: { id: BigInt(id), role: 'customer', deleted_at: null }
    });

    if (!customer) {
      throw new NotFoundError('Customer tidak ditemukan');
    }

    const now = new Date();
    // Soft delete customer and revoke any active grants atomically
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: BigInt(id) },
        data: {
          deleted_at: now,
          is_active: false
        }
      });

      await tx.accessGrant.updateMany({
        where: {
          user_id: BigInt(id),
          revoked_at: null,
          expires_at: { gt: now }
        },
        data: {
          revoked_at: now,
          revoked_by: BigInt(adminId)
        }
      });

      await tx.auditLog.create({
        data: {
          actor_id: BigInt(adminId),
          action: 'customer.delete',
          entity_type: 'user',
          entity_id: BigInt(id),
          meta: { email: customer.email }
        }
      });
    });

    return { message: 'Customer berhasil dihapus' };
  }
}
