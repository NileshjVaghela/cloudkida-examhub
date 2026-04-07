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

// Mock console.log to capture logs
const originalConsoleLog = console.log;
let logOutput: string[] = [];

beforeAll(() => {
  console.log = jest.fn((message: string, data?: string) => {
    if (message === 'Request:' && data) {
      logOutput.push(data);
    }
    originalConsoleLog(message, data);
  });
});

afterAll(() => {
  console.log = originalConsoleLog;
});

// Setup and teardown
beforeAll(async () => {
  await setupTestDatabase();
}, 30000);

afterAll(async () => {
  await teardownTestDatabase();
}, 10000);

beforeEach(async () => {
  await clearAllTables();
  logOutput = []; // Clear logs before each test
});

describe('Request Logging Middleware Tests', () => {
  describe('Basic Request Logging', () => {
    it('should log GET requests with correct information', async () => {
      await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData).toMatchObject({
        method: 'GET',
        path: '/api/v1/non-existent',
        statusCode: 404,
        timestamp: expect.any(String),
        duration: expect.any(Number),
        ip: expect.any(String),
      });

      expect(logData.duration).toBeGreaterThan(0);
      expect(new Date(logData.timestamp)).toBeInstanceOf(Date);
    });

    it('should log POST requests with correct information', async () => {
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@test.com', password: 'password' })
        .expect(400);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData).toMatchObject({
        method: 'POST',
        path: '/api/v1/auth/login',
        statusCode: 400,
        timestamp: expect.any(String),
        duration: expect.any(Number),
        ip: expect.any(String),
      });
    });
  });

  describe('Authenticated Request Logging', () => {
    it('should include user ID in logs for authenticated requests', async () => {
      const user = await createTestUser({
        email: 'user@test.com',
        passwordHash: 'hashed_password',
        role: UserRole.USER,
      });
      const token = generateToken(user.id, user.email, user.role);

      await request(app)
        .get('/api/v1/exams')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData).toMatchObject({
        method: 'GET',
        path: '/api/v1/exams',
        statusCode: 200,
        userId: user.id,
        timestamp: expect.any(String),
        duration: expect.any(Number),
      });
    });

    it('should not include user ID for unauthenticated requests', async () => {
      await request(app)
        .get('/api/v1/exams')
        .expect(401);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData).toMatchObject({
        method: 'GET',
        path: '/api/v1/exams',
        statusCode: 401,
        timestamp: expect.any(String),
        duration: expect.any(Number),
      });

      expect(logData.userId).toBeUndefined();
    });
  });

  describe('Request Duration Logging', () => {
    it('should measure and log request duration', async () => {
      await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData.duration).toBeGreaterThan(0);
      expect(typeof logData.duration).toBe('number');
    });
  });

  describe('Request Headers Logging', () => {
    it('should log user agent when provided', async () => {
      await request(app)
        .get('/api/v1/non-existent')
        .set('User-Agent', 'Test-Agent/1.0')
        .expect(404);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData.userAgent).toBe('Test-Agent/1.0');
    });

    it('should handle missing user agent gracefully', async () => {
      await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      // userAgent should be undefined or not present
      expect(logData.userAgent).toBeUndefined();
    });
  });

  describe('Multiple Requests Logging', () => {
    it('should log multiple requests separately', async () => {
      await request(app)
        .get('/api/v1/non-existent-1')
        .expect(404);

      await request(app)
        .post('/api/v1/non-existent-2')
        .expect(404);

      expect(logOutput).toHaveLength(2);

      const log1 = JSON.parse(logOutput[0]);
      const log2 = JSON.parse(logOutput[1]);

      expect(log1.path).toBe('/api/v1/non-existent-1');
      expect(log1.method).toBe('GET');

      expect(log2.path).toBe('/api/v1/non-existent-2');
      expect(log2.method).toBe('POST');

      // Timestamps should be different
      expect(log1.timestamp).not.toBe(log2.timestamp);
    });
  });

  describe('Error Response Logging', () => {
    it('should log error responses with correct status codes', async () => {
      await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData.statusCode).toBe(404);
    });

    it('should log validation errors with correct status codes', async () => {
      await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'invalid-email' })
        .expect(400);

      expect(logOutput).toHaveLength(1);
      const logData = JSON.parse(logOutput[0]);

      expect(logData.statusCode).toBe(400);
    });
  });
});
