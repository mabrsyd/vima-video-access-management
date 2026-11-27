import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app';

describe('Auth Module Integration Tests', () => {
  it('should return 400 when login payload is missing or invalid', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'invalid-email',
      password: ''
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return 401 when email or password is wrong', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@mediatama.test',
      password: 'WrongPassword123!'
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('should login successfully as admin with valid credentials, set httpOnly cookie, and omit token from JSON body', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@mediatama.test',
      password: 'Admin#12345'
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toBeDefined();
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.token).toBeUndefined();

    // Check Set-Cookie attributes
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('token=');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('Path=/');
    expect(cookies[0]).toContain('SameSite=Lax');
  });

  it('should login successfully as customer1 and get profile via /auth/me using httpOnly cookie agent', async () => {
    const agent = request.agent(app);

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'customer1@mediatama.test',
      password: 'Customer#12345'
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeUndefined();

    const meRes = await agent.get('/api/auth/me');

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('customer1@mediatama.test');
    expect(meRes.body.data.user.role).toBe('customer');
  });

  it('should return 401 on /auth/me without cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('should rate limit POST /api/auth/login after 10 attempts per IP+email and return 429', async () => {
    const targetEmail = `ratelimit-${Date.now()}@mediatama.test`;

    for (let i = 0; i < 10; i++) {
      const attempt = await request(app).post('/api/auth/login').send({
        email: targetEmail,
        password: 'WrongPassword123!'
      });
      expect(attempt.status).toBe(401);
    }

    const blockedRes = await request(app).post('/api/auth/login').send({
      email: targetEmail,
      password: 'WrongPassword123!'
    });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
