import * as fc from 'fast-check';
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

describe('API Response Property Tests', () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    // Create admin user
    const admin = await createTestUser({
      email: 'admin@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.ADMIN,
    });
    adminToken = generateToken(admin.id, admin.email, admin.role);

    // Create regular user
    const user = await createTestUser({
      email: 'user@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });
    userToken = generateToken(user.id, user.email, user.role);
  });

  // Property 34: HTTP status code correctness
  test('Property 34: HTTP status code correctness', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          { method: 'GET', path: '/api/v1/exams', expectedStatus: 200, token: 'user' },
          { method: 'GET', path: '/api/v1/non-existent', expectedStatus: 404, token: null },
          { method: 'GET', path: '/api/v1/exams', expectedStatus: 401, token: null },
          { method: 'GET', path: '/api/v1/admin/dashboard/stats', expectedStatus: 403, token: 'user' },
          { method: 'GET', path: '/api/v1/admin/dashboard/stats', expectedStatus: 200, token: 'admin' }
        ),
        async (testCase) => {
          let requestBuilder = request(app)[testCase.method.toLowerCase() as 'get'](testCase.path);
          
          if (testCase.token === 'admin') {
            requestBuilder = requestBuilder.set('Authorization', `Bearer ${adminToken}`);
          } else if (testCase.token === 'user') {
            requestBuilder = requestBuilder.set('Authorization', `Bearer ${userToken}`);
          }

          const response = await requestBuilder;

          // Property: Response status should match expected status
          expect(response.status).toBe(testCase.expectedStatus);
        }
      ),
      { numRuns: 10 }
    );
  });

  // Property 35: Success response format consistency
  test('Property 35: Success response format consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          { method: 'GET', path: '/api/v1/exams', token: 'user' },
          { method: 'GET', path: '/api/v1/admin/dashboard/stats', token: 'admin' }
        ),
        async (testCase) => {
          const response = await request(app)
            [testCase.method.toLowerCase() as 'get'](testCase.path)
            .set('Authorization', `Bearer ${testCase.token === 'admin' ? adminToken : userToken}`)
            .expect(200);

          // Property: Success responses should have consistent structure
          expect(response.body).toBeDefined();
          expect(typeof response.body).toBe('object');
          
          // Property: Success responses should not have error field
          expect(response.body.error).toBeUndefined();
          
          // Property: Response should have valid JSON structure
          expect(() => JSON.stringify(response.body)).not.toThrow();
        }
      ),
      { numRuns: 5 }
    );
  });

  // Property 36: Error response format consistency
  test('Property 36: Error response format consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          { method: 'GET', path: '/api/v1/non-existent', expectedStatus: 404 },
          { method: 'GET', path: '/api/v1/exams', expectedStatus: 401 },
          { method: 'GET', path: '/api/v1/admin/dashboard/stats', expectedStatus: 403, token: 'user' }
        ),
        async (testCase) => {
          let requestBuilder = request(app)[testCase.method.toLowerCase() as 'get'](testCase.path);
          
          if (testCase.token === 'user') {
            requestBuilder = requestBuilder.set('Authorization', `Bearer ${userToken}`);
          }

          const response = await requestBuilder.expect(testCase.expectedStatus);

          // Property: Error responses should have consistent structure
          expect(response.body).toBeDefined();
          expect(response.body.error).toBeDefined();
          
          // Property: Error object should have required fields
          expect(response.body.error.message).toBeDefined();
          expect(typeof response.body.error.message).toBe('string');
          expect(response.body.error.statusCode).toBe(testCase.expectedStatus);
          expect(response.body.error.timestamp).toBeDefined();
          expect(typeof response.body.error.timestamp).toBe('string');
          
          // Property: Timestamp should be valid ISO string
          expect(new Date(response.body.error.timestamp)).toBeInstanceOf(Date);
        }
      ),
      { numRuns: 10 }
    );
  });

  // Property 37: Input validation with detailed errors
  test('Property 37: Input validation with detailed errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.oneof(
            fc.constant('invalid-email'),
            fc.constant(''),
            fc.constant('not-an-email')
          ),
          password: fc.oneof(
            fc.constant('123'), // Too short
            fc.constant(''),    // Empty
            fc.constant('ab')   // Too short
          )
        }),
        async (invalidData) => {
          const response = await request(app)
            .post('/api/v1/auth/register')
            .send(invalidData)
            .expect(400);

          // Property: Validation errors should have consistent structure
          expect(response.body).toBeDefined();
          expect(response.body.error).toBeDefined();
          expect(response.body.error.message).toBe('Validation Error');
          expect(response.body.error.statusCode).toBe(400);
          expect(response.body.error.details).toBeDefined();
          expect(Array.isArray(response.body.error.details)).toBe(true);
          
          // Property: Each validation error should have field and message
          response.body.error.details.forEach((detail: any) => {
            expect(detail.field).toBeDefined();
            expect(typeof detail.field).toBe('string');
            expect(detail.message).toBeDefined();
            expect(typeof detail.message).toBe('string');
          });
          
          // Property: Should have at least one validation error
          expect(response.body.error.details.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 8 }
    );
  });

  // Property 38: Response headers consistency
  test('Property 38: Response headers consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          { method: 'GET', path: '/api/v1/exams', token: 'user' },
          { method: 'GET', path: '/api/v1/non-existent', token: null },
          { method: 'POST', path: '/api/v1/auth/register', body: { email: 'invalid' }, token: null }
        ),
        async (testCase) => {
          let requestBuilder = request(app)[testCase.method.toLowerCase() as 'get' | 'post'](testCase.path);
          
          if (testCase.token === 'user') {
            requestBuilder = requestBuilder.set('Authorization', `Bearer ${userToken}`);
          }
          
          if (testCase.body) {
            requestBuilder = requestBuilder.send(testCase.body);
          }

          const response = await requestBuilder;

          // Property: All responses should have Content-Type header
          expect(response.headers['content-type']).toBeDefined();
          expect(response.headers['content-type']).toContain('application/json');
          
          // Property: All responses should have rate limit headers
          expect(response.headers['x-ratelimit-limit']).toBeDefined();
          expect(response.headers['x-ratelimit-remaining']).toBeDefined();
          expect(response.headers['x-ratelimit-reset']).toBeDefined();
        }
      ),
      { numRuns: 5 }
    );
  });

  // Property 39: CRUD operation consistency
  test('Property 39: CRUD operation consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }),
          description: fc.string({ minLength: 1, maxLength: 500 }),
          durationMinutes: fc.integer({ min: 1, max: 300 }),
          maxMarks: fc.integer({ min: 1, max: 1000 })
        }),
        async (examData) => {
          // Create exam
          const createResponse = await request(app)
            .post('/api/v1/exams')
            .set('Authorization', `Bearer ${adminToken}`)
            .send(examData)
            .expect(201);

          // Property: Create response should have consistent structure
          expect(createResponse.body).toBeDefined();
          expect(createResponse.body.id).toBeDefined();
          expect(typeof createResponse.body.id).toBe('string');
          expect(createResponse.body.title).toBe(examData.title);
          expect(createResponse.body.description).toBe(examData.description);

          const examId = createResponse.body.id;

          // Read exam
          const readResponse = await request(app)
            .get(`/api/v1/exams/${examId}`)
            .set('Authorization', `Bearer ${userToken}`)
            .expect(200);

          // Property: Read response should match created data
          expect(readResponse.body.id).toBe(examId);
          expect(readResponse.body.title).toBe(examData.title);
          expect(readResponse.body.description).toBe(examData.description);

          // Update exam
          const updateData = { title: `Updated ${examData.title}` };
          const updateResponse = await request(app)
            .put(`/api/v1/exams/${examId}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send(updateData)
            .expect(200);

          // Property: Update response should reflect changes
          expect(updateResponse.body.title).toBe(updateData.title);
          expect(updateResponse.body.id).toBe(examId);

          // Delete exam
          await request(app)
            .delete(`/api/v1/exams/${examId}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .expect(200);

          // Property: Deleted exam should not be accessible
          await request(app)
            .get(`/api/v1/exams/${examId}`)
            .set('Authorization', `Bearer ${userToken}`)
            .expect(404);
        }
      ),
      { numRuns: 3 }
    );
  });
});
