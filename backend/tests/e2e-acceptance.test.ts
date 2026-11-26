import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('VIMA Complete End-to-End Acceptance Criteria Workflow', () => {
  let adminToken: string;
  let customerAToken: string;
  let customerBToken: string;
  let customerAId: number;
  let videoXId: number;
  let request1Id: number;
  let grant1Id: number;
  let request2Id: number;
  let grant2Id: number;

  beforeAll(async () => {
    // 1. Admin Login
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@mediatama.test',
      password: 'Admin#12345'
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.token;

    // Customer B Login (existing customer2)
    const cBLogin = await request(app).post('/api/auth/login').send({
      email: 'customer2@mediatama.test',
      password: 'Customer#12345'
    });
    expect(cBLogin.status).toBe(200);
    customerBToken = cBLogin.body.data.token;
  });

  it('Step 1: Admin creates Customer A', async () => {
    const res = await request(app)
      .post('/api/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Customer A Acceptance',
        email: 'customer_a@mediatama.test',
        password: 'Password#123'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('customer_a@mediatama.test');
    customerAId = Number(res.body.data.id);
  });

  it('Step 2: Admin uploads Video X (file upload, not URL)', async () => {
    const sampleMp4Buffer = Buffer.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70,
      0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
      0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
      0x6d, 0x70, 0x34, 0x31,
      0x00, 0x00, 0x00, 0x08, 0x66, 0x72, 0x65, 0x65,
      0x00, 0x00, 0x00, 0x10, 0x6d, 0x64, 0x61, 0x74
    ]);

    const res = await request(app)
      .post('/api/videos')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Video X E2E Testing')
      .field('description', 'Materi uji coba persetujuan menonton berbatas waktu.')
      .field('status', 'published')
      .attach('file', sampleMp4Buffer, 'video_x_test.mp4');

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Video X E2E Testing');
    videoXId = Number(res.body.data.id);
  });

  it('Step 3: Customer A logs in and views Video X with access_state = none', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'customer_a@mediatama.test',
      password: 'Password#123'
    });
    expect(loginRes.status).toBe(200);
    customerAToken = loginRes.body.data.token;

    const videoRes = await request(app)
      .get(`/api/videos/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(videoRes.status).toBe(200);
    expect(videoRes.body.data.access_state).toBe('none');
  });

  it('Step 4: Customer A requests access to Video X (Pending status)', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        video_id: videoXId,
        note: 'Mohon izin menonton materi Video X untuk pengujian.'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
    request1Id = Number(res.body.data.id);

    // Pressing request again must be rejected (409 Conflict)
    const duplicateRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        video_id: videoXId
      });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error.code).toBe('CONFLICT');
  });

  it('Step 5: Admin sees pending request and approves with 2 minutes duration', async () => {
    const res = await request(app)
      .patch(`/api/requests/${request1Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ duration_minutes: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.request.status).toBe('approved');
    expect(res.body.data.grant).toBeDefined();
    grant1Id = Number(res.body.data.grant.id);
  });

  it('Step 6: Customer A watches Video X with active countdown & Range streaming', async () => {
    // Check access_state is active
    const videoRes = await request(app)
      .get(`/api/videos/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(videoRes.status).toBe(200);
    expect(videoRes.body.data.access_state).toBe('active');
    expect(videoRes.body.data.remaining_seconds).toBeGreaterThan(0);

    // Stream Video X
    const streamRes = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(streamRes.status).toBe(200);
    expect(streamRes.headers['content-type']).toBe('video/mp4');

    // Seek / Range test
    const rangeRes = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Range', 'bytes=0-15');

    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['content-range']).toContain('bytes 0-15/');
  });

  it('Step 7: Unauthenticated request to /api/stream/X returns 401', async () => {
    const res = await request(app).get(`/api/stream/${videoXId}`);
    expect(res.status).toBe(401);
  });

  it('Step 8: Customer B (without grant) request to /api/stream/X returns 403', async () => {
    const res = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerBToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCESS_DENIED');
  });

  it('Step 9: After 2 minutes, access expires -> stream rejected with 403 ACCESS_EXPIRED', async () => {
    // Fast-forward grant expires_at to 1 minute ago
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
    await prisma.accessGrant.update({
      where: { id: BigInt(grant1Id) },
      data: { expires_at: oneMinuteAgo }
    });

    // Customer A attempts to stream -> 403 ACCESS_EXPIRED
    const streamRes = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(streamRes.status).toBe(403);
    expect(streamRes.body.error.code).toBe('ACCESS_EXPIRED');

    // Video access_state is now expired
    const videoRes = await request(app)
      .get(`/api/videos/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(videoRes.status).toBe(200);
    expect(videoRes.body.data.access_state).toBe('expired');
  });

  it('Step 10: Customer A requests access again (Re-request)', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        video_id: videoXId,
        note: 'Mohon perpanjangan izin menonton video X.'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
    request2Id = Number(res.body.data.id);
  });

  it('Step 11: Admin approves second request, Customer A can watch again', async () => {
    const approveRes = await request(app)
      .patch(`/api/requests/${request2Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ duration_minutes: 60 });

    expect(approveRes.status).toBe(200);
    grant2Id = Number(approveRes.body.data.grant.id);

    // Customer A can stream again
    const streamRes = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(streamRes.status).toBe(200);
  });

  it('Step 12: Admin revokes grant -> stream is immediately severed (403 ACCESS_REVOKED)', async () => {
    const revokeRes = await request(app)
      .patch(`/api/grants/${grant2Id}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(revokeRes.status).toBe(200);

    // Streaming is immediately blocked
    const streamRes = await request(app)
      .get(`/api/stream/${videoXId}`)
      .set('Authorization', `Bearer ${customerAToken}`);

    expect(streamRes.status).toBe(403);
    expect(streamRes.body.error.code).toBe('ACCESS_REVOKED');
  });

  it('Step 13: Admin CRUD Customer & Video; Customer cannot access Admin endpoints', async () => {
    // Customer cannot view customers list
    const forbiddenRes = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Admin updates Customer A
    const updateRes = await request(app)
      .patch(`/api/customers/${customerAId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Customer A Renamed' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Customer A Renamed');

    // Admin soft-deletes Customer A
    const deleteRes = await request(app)
      .delete(`/api/customers/${customerAId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    // Customer A cannot login anymore
    const loginFail = await request(app).post('/api/auth/login').send({
      email: 'customer_a@mediatama.test',
      password: 'Password#123'
    });
    expect(loginFail.status).toBe(401);
  });
});
