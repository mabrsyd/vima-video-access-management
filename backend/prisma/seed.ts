import { PrismaClient, Role, VideoStatus, RequestStatus, WatchEvent } from '@prisma/client';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Ensure uploads folder exists
  const uploadsDir = path.join(__dirname, '../uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Create sample video file buffers (minimal valid MP4 header)
  const sampleMp4Buffer = Buffer.from([
    0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, // size 28, 'ftyp'
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00, // 'isom', minor_version
    0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32, // 'isom', 'iso2'
    0x6d, 0x70, 0x34, 0x31,                         // 'mp41'
    0x00, 0x00, 0x00, 0x08, 0x66, 0x72, 0x65, 0x65, // size 8, 'free'
    0x00, 0x00, 0x00, 0x10, 0x6d, 0x64, 0x61, 0x74, // size 16, 'mdat'
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
  ]);

  const file1Name = 'seed-sample-video-1.mp4';
  const file2Name = 'seed-sample-video-2.mp4';

  fs.writeFileSync(path.join(uploadsDir, file1Name), sampleMp4Buffer);
  fs.writeFileSync(path.join(uploadsDir, file2Name), sampleMp4Buffer);

  // Clear existing data and reset auto-increment counters
  await prisma.$executeRawUnsafe(`SET FOREIGN_KEY_CHECKS = 0;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE audit_logs;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE watch_logs;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE access_grants;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE access_requests;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE videos;`);
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE users;`);
  await prisma.$executeRawUnsafe(`SET FOREIGN_KEY_CHECKS = 1;`);

  const adminPasswordHash = await bcrypt.hash('Admin#12345', 12);
  const customerPasswordHash = await bcrypt.hash('Customer#12345', 12);

  // 1. Create Users
  const admin = await prisma.user.create({
    data: {
      name: 'Administrator Mediatama',
      email: 'admin@mediatama.test',
      password_hash: adminPasswordHash,
      role: Role.admin,
      is_active: true
    }
  });

  const customer1 = await prisma.user.create({
    data: {
      name: 'Customer Demo 1',
      email: 'customer1@mediatama.test',
      password_hash: customerPasswordHash,
      role: Role.customer,
      is_active: true
    }
  });

  const customer2 = await prisma.user.create({
    data: {
      name: 'Customer Demo 2',
      email: 'customer2@mediatama.test',
      password_hash: customerPasswordHash,
      role: Role.customer,
      is_active: true
    }
  });

  console.log(`Created users: Admin (${admin.email}), Customer 1 (${customer1.email}), Customer 2 (${customer2.email})`);

  // 2. Create Videos
  const video1 = await prisma.video.create({
    data: {
      title: 'Company Profile Mediatama 2026',
      description: 'Pengenalan profil perusahaan, visi, misi, dan portofolio solusi teknologi informasi CV Mediatama Solo.',
      file_name: file1Name,
      original_name: 'company-profile-mediatama.mp4',
      mime_type: 'video/mp4',
      size_bytes: BigInt(sampleMp4Buffer.length),
      duration_sec: 180,
      status: VideoStatus.published,
      created_by: admin.id
    }
  });

  const video2 = await prisma.video.create({
    data: {
      title: 'Tutorial & Onboarding Sistem VIMA',
      description: 'Panduan lengkap penggunaan fitur video access management system, alur persetujuan, dan pemutaran video.',
      file_name: file2Name,
      original_name: 'tutorial-sistem-vima.mp4',
      mime_type: 'video/mp4',
      size_bytes: BigInt(sampleMp4Buffer.length),
      duration_sec: 240,
      status: VideoStatus.published,
      created_by: admin.id
    }
  });

  console.log(`Created videos: "${video1.title}", "${video2.title}"`);

  // 3. Create Sample Access Requests & Grants
  const now = new Date();

  // (A) Customer 1: Active Grant for Video 1 (Expires in 2 hours)
  const reqActive = await prisma.accessRequest.create({
    data: {
      user_id: customer1.id,
      video_id: video1.id,
      status: RequestStatus.approved,
      note: 'Mohon izin menonton company profile untuk kebutuhan evaluasi.',
      admin_note: 'Disetujui untuk peninjauan evaluasi.',
      decided_by: admin.id,
      decided_at: now
    }
  });

  const activeStartsAt = new Date(now.getTime() - 10 * 60 * 1000); // 10 minutes ago
  const activeExpiresAt = new Date(now.getTime() + 120 * 60 * 1000); // 2 hours from now

  await prisma.accessGrant.create({
    data: {
      request_id: reqActive.id,
      user_id: customer1.id,
      video_id: video1.id,
      starts_at: activeStartsAt,
      expires_at: activeExpiresAt,
      created_by: admin.id
    }
  });

  // (B) Customer 1: Pending Request for Video 2
  await prisma.accessRequest.create({
    data: {
      user_id: customer1.id,
      video_id: video2.id,
      status: RequestStatus.pending,
      note: 'Ingin mempelajari tutorial onboarding sistem VIMA.'
    }
  });

  // (C) Customer 2: Expired Grant for Video 1 (Expired 30 minutes ago)
  const expiredPast = new Date(now.getTime() - 2 * 60 * 60 * 1000); // 2 hours ago
  const expiredEnded = new Date(now.getTime() - 30 * 60 * 1000); // 30 minutes ago

  const reqExpired = await prisma.accessRequest.create({
    data: {
      user_id: customer2.id,
      video_id: video1.id,
      status: RequestStatus.approved,
      note: 'Permintaan akses menonton video company profile.',
      admin_note: 'Akses 1 jam diberikan.',
      decided_by: admin.id,
      decided_at: expiredPast
    }
  });

  await prisma.accessGrant.create({
    data: {
      request_id: reqExpired.id,
      user_id: customer2.id,
      video_id: video1.id,
      starts_at: expiredPast,
      expires_at: expiredEnded,
      created_by: admin.id
    }
  });

  // 4. Initial Audit Logs
  await prisma.auditLog.create({
    data: {
      actor_id: admin.id,
      action: 'system.seed',
      entity_type: 'system',
      meta: { message: 'Database initialized with demo seeds' }
    }
  });

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
