import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';

let adminToken: string;
let customer1Token: string;
let customer2Token: string;
let video1Id: number;
let video2Id: number;
let pendingRequestId: number;

beforeAll(async () => {
  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@mediatama.test',
    password: 'Admin#12345'
  });
  adminToken = adminLogin.body.data.token;

  const c1Login = await request(app).post('/api/auth/login').send({
    email: 'customer1@mediatama.test',
    password: 'Customer#12345'
  });
  customer1Token = c1Login.body.data.token;

  const c2Login = await request(app).post('/api/auth/login').send({
    email: 'customer2@mediatama.test',
    password: 'Customer#12345'
  });
  customer2Token = c2Login.body.data.token;

  // Retrieve actual video IDs and pending request ID
  const videosRes = await request(app)
    .get('/api/videos')
    .set('Authorization', `Bearer ${adminToken}`);
  const videos = videosRes.body.data;
  const v1 = videos.find((v: any) => v.title.includes('Company Profile'));
  const v2 = videos.find((v: any) => v.title.includes('Tutorial'));
  video1Id = Number(v1.id);
  video2Id = Number(v2.id);

  const reqsRes = await request(app)
    .get('/api/requests?status=pending')
    .set('Authorization', `Bearer ${adminToken}`);
  pendingRequestId = Number(reqsRes.body.data[0].id);
});

describe('Role Separation & Business Logic Tests', () => {
  it('customer cannot access admin endpoints (/api/customers) -> 403', async () => {
    const res = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${customer1Token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('admin can access /api/customers -> 200', async () => {
    const res = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('customer cannot request access if pending request already exists -> 409 Conflict', async () => {
    // In seed, customer1 already has pending request for video 2
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        video_id: video2Id,
        note: 'Ingin request lagi'
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('admin can approve pending request (Video 2 for Customer 1) and create grant', async () => {
    const res = await request(app)
      .patch(`/api/requests/${pendingRequestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ duration_minutes: 120 });

    expect(res.status).toBe(200);
    expect(res.body.data.request.status).toBe('approved');
    expect(res.body.data.grant).toBeDefined();
    expect(res.body.data.grant.request_id).toBe(pendingRequestId);
  });

  it('customer cannot request access if active grant already exists -> 409 Conflict', async () => {
    // Customer 1 now has active grant for video 2
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        video_id: video2Id,
        note: 'Request ulang saat grant masih aktif'
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('approving already approved request returns 409 Conflict', async () => {
    const res = await request(app)
      .patch(`/api/requests/${pendingRequestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ duration_minutes: 60 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('uploading non-video file (e.g. .txt) returns 415 Unsupported Media Type', async () => {
    const res = await request(app)
      .post('/api/videos')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Test Invalid File')
      .attach('file', Buffer.from('this is plain text'), 'document.txt');

    expect(res.status).toBe(415);
  });
});
