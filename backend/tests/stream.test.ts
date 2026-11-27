import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';

const adminAgent = request.agent(app);
const customer1Agent = request.agent(app);
const customer2Agent = request.agent(app);

let video1Id: number;
let customer1GrantId: number;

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

  // Retrieve actual video ID and grant ID
  const videosRes = await adminAgent.get('/api/videos');
  const videos = videosRes.body.data;
  const v1 = videos.find((v: any) => v.title.includes('Company Profile'));
  video1Id = Number(v1.id);

  const grantsRes = await adminAgent.get('/api/grants?status=active');
  const activeGrant = grantsRes.body.data.find(
    (g: any) => g.user.email === 'customer1@mediatama.test' && Number(g.video_id) === video1Id
  );
  customer1GrantId = Number(activeGrant.id);
});

describe('Video Streaming & Security Tests', () => {
  it('streaming without authentication returns 401 Unauthorized', async () => {
    const res = await request(app).get(`/api/stream/${video1Id}`);
    expect(res.status).toBe(401);
  });

  it('admin can always stream video (preview) -> 200 or 206', async () => {
    const res = await adminAgent.get(`/api/stream/${video1Id}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['accept-ranges']).toBe('bytes');
  });

  it('customer1 with active grant can stream video 1 -> 200', async () => {
    const res = await customer1Agent.get(`/api/stream/${video1Id}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['accept-ranges']).toBe('bytes');
  });

  it('streaming supports HTTP Range header -> 206 Partial Content', async () => {
    const res = await customer1Agent
      .get(`/api/stream/${video1Id}`)
      .set('Range', 'bytes=0-10');

    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toContain('bytes 0-10/');
    expect(res.headers['content-length']).toBe('11');
  });

  it('invalid HTTP Range returns 416 Range Not Satisfiable', async () => {
    const res = await customer1Agent
      .get(`/api/stream/${video1Id}`)
      .set('Range', 'bytes=999999-1000000');

    expect(res.status).toBe(416);
  });

  it('customer2 with expired grant is denied streaming -> 403 ACCESS_EXPIRED', async () => {
    const res = await customer2Agent.get(`/api/stream/${video1Id}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCESS_EXPIRED');
  });

  it('revoking active grant immediately cuts off access -> 403 ACCESS_REVOKED', async () => {
    const revokeRes = await adminAgent.patch(`/api/grants/${customer1GrantId}/revoke`);
    expect(revokeRes.status).toBe(200);

    const streamRes = await customer1Agent.get(`/api/stream/${video1Id}`);
    expect(streamRes.status).toBe(403);
    expect(streamRes.body.error.code).toBe('ACCESS_REVOKED');
  });
});
