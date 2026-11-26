import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';

let adminToken: string;
let customer1Token: string;
let customer2Token: string;
let video1Id: number;
let customer1GrantId: number;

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

  // Retrieve actual video ID and grant ID
  const videosRes = await request(app)
    .get('/api/videos')
    .set('Authorization', `Bearer ${adminToken}`);
  const videos = videosRes.body.data;
  const v1 = videos.find((v: any) => v.title.includes('Company Profile'));
  video1Id = Number(v1.id);

  const grantsRes = await request(app)
    .get('/api/grants?status=active')
    .set('Authorization', `Bearer ${adminToken}`);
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
    const res = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['accept-ranges']).toBe('bytes');
  });

  it('customer1 with active grant can stream video 1 -> 200', async () => {
    const res = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${customer1Token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['accept-ranges']).toBe('bytes');
  });

  it('streaming supports HTTP Range header -> 206 Partial Content', async () => {
    const res = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .set('Range', 'bytes=0-10');

    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toContain('bytes 0-10/');
    expect(res.headers['content-length']).toBe('11');
  });

  it('invalid HTTP Range returns 416 Range Not Satisfiable', async () => {
    const res = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .set('Range', 'bytes=999999-1000000');

    expect(res.status).toBe(416);
  });

  it('customer2 with expired grant is denied streaming -> 403 ACCESS_EXPIRED', async () => {
    // In seed, customer2 has expired grant for video 1
    const res = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${customer2Token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCESS_EXPIRED');
  });

  it('revoking active grant immediately cuts off access -> 403 ACCESS_REVOKED', async () => {
    // Revoke customer1's grant
    const revokeRes = await request(app)
      .patch(`/api/grants/${customer1GrantId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(revokeRes.status).toBe(200);

    // Now customer1 tries to stream video 1
    const streamRes = await request(app)
      .get(`/api/stream/${video1Id}`)
      .set('Authorization', `Bearer ${customer1Token}`);

    expect(streamRes.status).toBe(403);
    expect(streamRes.body.error.code).toBe('ACCESS_REVOKED');
  });
});
