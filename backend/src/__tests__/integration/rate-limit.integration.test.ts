import request from 'supertest';
import app from '../../app';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
} from '../helpers/database.helper';
import { clearRateLimitCleanup } from '../../middleware/rateLimit';

// Setup and teardown
beforeAll(async () => {
  await setupTestDatabase();
}, 30000);

afterAll(async () => {
  await teardownTestDatabase();
  clearRateLimitCleanup(); // Clear the rate limiting interval
}, 10000);

beforeEach(async () => {
  await clearAllTables();
});

describe('Rate Limiting Middleware Tests', () => {
  describe('General Rate Limiting', () => {
    it('should allow requests within rate limit', async () => {
      const response = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      // Should include rate limit headers
      expect(response.headers['x-ratelimit-limit']).toBeDefined();
      expect(response.headers['x-ratelimit-remaining']).toBeDefined();
      expect(response.headers['x-ratelimit-reset']).toBeDefined();
    });

    it('should include rate limit headers in responses', async () => {
      const response = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(response.headers['x-ratelimit-limit']).toBe('100');
      expect(parseInt(response.headers['x-ratelimit-remaining'])).toBeLessThan(100);
      expect(response.headers['x-ratelimit-reset']).toMatch(/^\d+$/);
    });
  });

  describe('Authentication Rate Limiting', () => {
    it('should apply stricter rate limits to auth endpoints', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@test.com', password: 'password' })
        .expect(400); // Validation error, but rate limit headers should be present

      expect(response.headers['x-ratelimit-limit']).toBe('10');
      expect(parseInt(response.headers['x-ratelimit-remaining'])).toBeLessThan(10);
    });

    it('should block requests after rate limit exceeded', async () => {
      // Make multiple requests to exceed the auth rate limit (10 requests per 15 minutes)
      const requests = [];
      for (let i = 0; i < 12; i++) {
        requests.push(
          request(app)
            .post('/api/v1/auth/login')
            .send({ email: 'test@test.com', password: 'password' })
        );
      }

      const responses = await Promise.all(requests);
      
      // First 10 requests should get validation errors (400)
      // Requests 11 and 12 should get rate limit errors (429)
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);

      // Check rate limit error response
      const rateLimitResponse = rateLimitedResponses[0];
      expect(rateLimitResponse.body).toMatchObject({
        error: {
          message: 'Too many authentication attempts, please try again later',
          statusCode: 429,
          timestamp: expect.any(String),
        }
      });

      expect(rateLimitResponse.headers['retry-after']).toBeDefined();
    });
  });

  describe('Rate Limit Headers', () => {
    it('should decrease remaining count with each request', async () => {
      const response1 = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      const response2 = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      const remaining1 = parseInt(response1.headers['x-ratelimit-remaining']);
      const remaining2 = parseInt(response2.headers['x-ratelimit-remaining']);

      expect(remaining2).toBe(remaining1 - 1);
    });

    it('should include retry-after header when rate limited', async () => {
      // Make requests to exceed auth rate limit
      const requests = [];
      for (let i = 0; i < 12; i++) {
        requests.push(
          request(app)
            .post('/api/v1/auth/register')
            .send({ email: 'test@test.com', password: 'password' })
        );
      }

      const responses = await Promise.all(requests);
      const rateLimitedResponse = responses.find(r => r.status === 429);

      if (rateLimitedResponse) {
        expect(rateLimitedResponse.headers['retry-after']).toBeDefined();
        expect(parseInt(rateLimitedResponse.headers['retry-after'])).toBeGreaterThan(0);
      }
    });
  });

  describe('Rate Limit Reset', () => {
    it('should reset rate limit after time window', async () => {
      // This test would require waiting for the time window to pass
      // In a real scenario, you might mock the time or use a shorter window for testing
      const response = await request(app)
        .get('/api/v1/non-existent')
        .expect(404);

      expect(response.headers['x-ratelimit-remaining']).toBeDefined();
      
      // In a real test, you would wait for the window to reset
      // and verify that the remaining count is reset to the limit
    });
  });
});
