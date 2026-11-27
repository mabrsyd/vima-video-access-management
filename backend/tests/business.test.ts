import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';

const adminAgent = request.agent(app);
const customer1Agent = request.agent(app);
const customer2Agent = request.agent(app);

let video1Id: number;
let video2Id: number;
let pendingRequestId: number;

beforeAll(async () => {
  const adminLogin = await adminAgent.post('/api/auth/login').send({
    email: 'admin@mediatama.test',
    password: 'Admin#12345'
  });
  expect(adminLogin.status).toBe(200);

  const c1Login = await customer1Agent.post('/api/auth/login').send({
    email: 'customer1@mediatama.test',
    password: 'Customer#12345'
  });
  expect(c1Login.status).toBe(200);

  const c2Login = await customer2Agent.post('/api/auth/login').send({
    email: 'customer2@mediatama.test',
    password: 'Customer#12345'
  });
  expect(c2Login.status).toBe(200);

  // Retrieve actual video IDs and pending request ID
  const videosRes = await adminAgent.get('/api/videos');
  const videos = videosRes.body.data;
  const v1 = videos.find((v: any) => v.title.includes('Company Profile'));
  const v2 = videos.find((v: any) => v.title.includes('Tutorial'));
  video1Id = Number(v1.id);
  video2Id = Number(v2.id);

  const reqsRes = await adminAgent.get('/api/requests?status=pending');
  pendingRequestId = Number(reqsRes.body.data[0].id);
});

describe('Role Separation & Business Logic Tests', () => {
  it('customer cannot access admin endpoints (/api/customers) -> 403', async () => {
    const res = await customer1Agent.get('/api/customers');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('admin can access /api/customers -> 200', async () => {
    const res = await adminAgent.get('/api/customers');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('customer cannot request access if pending request already exists -> 409 Conflict', async () => {
    const res = await customer1Agent.post('/api/requests').send({
      video_id: video2Id,
      note: 'Ingin request lagi'
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('admin can approve pending request (Video 2 for Customer 1) and create grant', async () => {
    const res = await adminAgent
      .patch(`/api/requests/${pendingRequestId}/approve`)
      .send({ duration_minutes: 120 });

    expect(res.status).toBe(200);
    expect(res.body.data.request.status).toBe('approved');
    expect(res.body.data.grant).toBeDefined();
    expect(res.body.data.grant.request_id).toBe(pendingRequestId);
  });

  it('customer cannot request access if active grant already exists -> 409 Conflict', async () => {
    const res = await customer1Agent.post('/api/requests').send({
      video_id: video2Id,
      note: 'Request ulang saat grant masih aktif'
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('approving already approved request returns 409 Conflict', async () => {
    const res = await adminAgent
      .patch(`/api/requests/${pendingRequestId}/approve`)
      .send({ duration_minutes: 60 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('uploading non-video file (e.g. .txt) returns 415 Unsupported Media Type', async () => {
    const res = await adminAgent
      .post('/api/videos')
      .field('title', 'Test Invalid File')
      .attach('file', Buffer.from('plain text not a video'), 'not-a-video.txt');

    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });
});
