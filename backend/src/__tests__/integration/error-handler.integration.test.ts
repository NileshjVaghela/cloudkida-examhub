import request from 'supertest';
import app from '../../app';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
} from '../helpers/database.helper';
import { UserRole } from '../../models';
import { generateToken } from '../../utils/jwt';

// Setup and teardown
beforeAll(async () => {
  await setupTestDatabase();
}, 30000);

afterAll(async () => {
  await teardownTestDatabase();
}, 10000);

beforeEach(async () => {
  await clearAllTables();
});

describe('Global Error Handler Tests', () => {
  let userToken: string;

  beforeEach(async () => {
    const user = await createTestUser({
      email: 'user@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });
    userToken = generateToken(user.id, user.email, user.role);
  });

  describe('404 Not Found Handler', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/v1/non-existent-route')
        .expect(404);

      expect(response.body).toMatchObject({
        error: {
          message: 'Route GET /api/v1/non-existent-route not found',
          statusCode: 404,
          timestamp: expect.any(String),
        }
      });
    });

    it('should return 404 for non-existent POST routes', async () => {
      const response = await request(app)
        .post('/api/v1/invalid-endpoint')
        .expect(404);

      expect(response.body).toMatchObject({
        error: {
          message: 'Route POST /api/v1/invalid-endpoint not found',
          statusCode: 404,
          timestamp: expect.any(String),
        }
      });
    });
  });

  describe('Authentication Errors', () => {
    it('should return 401 for missing token', async () => {
      const response = await request(app)
        .get('/api/v1/exams')
        .expect(401);

      expect(response.body).toMatchObject({
        error: {
          message: 'Access token is required',
          statusCode: 401,
          timestamp: expect.any(String),
        }
      });
    });
  });

  describe('Authorization Errors', () => {
    it('should return 403 for insufficient permissions', async () => {
      const response = await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      expect(response.body).toMatchObject({
        error: {
          message: 'Admin access required',
          statusCode: 403,
          timestamp: expect.any(String),
        }
      });
    });
  });

  describe('Validation Errors', () => {
    it('should return 400 for validation errors', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'invalid-email',
          password: '123', // Too short
        })
        .expect(400);

      expect(response.body).toMatchObject({
        error: {
          message: 'Validation Error',
          statusCode: 400,
          timestamp: expect.any(String),
          details: expect.any(Array),
        }
      });

      expect(response.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: expect.any(String),
            message: expect.any(String),
          })
        ])
      );
    });
  });

  describe('Error Response Format', () => {
    it('should include timestamp in all error responses', async () => {
      const response = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(response.body.error.timestamp).toBeDefined();
      expect(new Date(response.body.error.timestamp)).toBeInstanceOf(Date);
    });

    it('should not include stack trace in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(response.body.error.stack).toBeUndefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should include stack trace in development', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      // Test with auth error which has stack trace
      const authResponse = await request(app)
        .get('/api/v1/exams')
        .expect(401);

      expect(authResponse.body.error.stack).toBeDefined();

      process.env.NODE_ENV = originalEnv;
    });
  });
});
