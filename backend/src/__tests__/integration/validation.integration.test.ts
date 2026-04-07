import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Input Validation', () => {
  beforeAll(async () => {
    await initializeDatabase(getDatabaseConfig());
  });

  afterAll(async () => {
    await closeDatabase();
  });

  describe('POST /api/v1/auth/register - Validation', () => {
    it('should return 400 for missing email', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ password: 'password123' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('email');
      expect(response.body.errors[0].message).toContain('required');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'invalid-email', password: 'password123' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('email');
      expect(response.body.errors[0].message).toContain('valid email');
    });

    it('should return 400 for missing password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('password');
      expect(response.body.errors[0].message).toContain('required');
    });

    it('should return 400 for short password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'test@example.com', password: '12345' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('password');
      expect(response.body.errors[0].message).toContain('at least 6 characters');
    });

    it('should return 400 for multiple validation errors', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'invalid', password: '123' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors.length).toBe(2);
    });

    it('should pass validation with valid data', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'valid@example.com', password: 'password123' });

      expect(response.status).not.toBe(400);
    });
  });

  describe('POST /api/v1/auth/login - Validation', () => {
    it('should return 400 for missing email', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ password: 'password123' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('email');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'invalid-email', password: 'password123' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('email');
    });

    it('should return 400 for missing password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].field).toBe('password');
    });

    it('should pass validation with valid data', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@example.com', password: 'password123' });

      expect(response.status).not.toBe(400);
    });
  });
});
