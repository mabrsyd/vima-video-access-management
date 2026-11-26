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

  it('should login successfully as admin with valid credentials and set httpOnly cookie', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@mediatama.test',
      password: 'Admin#12345'
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toBeDefined();
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.token).toBeDefined();

    // Check set-cookie header
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('token=');
    expect(cookies[0]).toContain('HttpOnly');
  });

  it('should login successfully as customer1 and get profile via /auth/me', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'customer1@mediatama.test',
      password: 'Customer#12345'
    });

    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    // Call /auth/me using Authorization header
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('customer1@mediatama.test');
    expect(meRes.body.data.user.role).toBe('customer');
  });

  it('should return 401 on /auth/me without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
