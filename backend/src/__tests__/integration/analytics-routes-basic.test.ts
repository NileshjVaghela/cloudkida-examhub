import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Analytics Routes Basic Test', () => {
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    await initializeDatabase(getDatabaseConfig());

    // Create admin user
    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'admin@test.com', password: 'password123' });
    
    await executeQuery('UPDATE users SET role = ? WHERE email = ?', ['admin', 'admin@test.com']);
    
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    adminToken = adminLoginRes.body.token;

    // Create regular user
    const userRegisterRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'user@test.com', password: 'password123' });
    userToken = userRegisterRes.body.token;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should get dashboard stats as admin', async () => {
    const response = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.stats).toHaveProperty('totalExams');
    expect(response.body.stats).toHaveProperty('totalUsers');
    expect(response.body.stats).toHaveProperty('totalAttempts');
    expect(response.body.stats).toHaveProperty('totalQuestions');
    expect(response.body.stats).toHaveProperty('completionRate');
    expect(response.body.stats).toHaveProperty('averageScore');
  });

  it('should not allow user to access dashboard stats', async () => {
    const response = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(403);
  });

  it('should get exam analytics as admin', async () => {
    // Create a test exam first
    const examRes = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60
      });
    const examId = examRes.body.exam.id;

    const response = await request(app)
      .get(`/api/v1/admin/exams/${examId}/analytics`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.analytics).toHaveProperty('examId', examId);
    expect(response.body.analytics).toHaveProperty('examTitle', 'Test Exam');
    expect(response.body.analytics).toHaveProperty('totalAttempts');
    expect(response.body.analytics).toHaveProperty('completionRate');
    expect(response.body.analytics).toHaveProperty('questionAnalytics');
  });

  it('should handle non-existent exam analytics', async () => {
    const response = await request(app)
      .get('/api/v1/admin/exams/non-existent-id/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('Exam not found');
  });

  it('should require authentication', async () => {
    const response = await request(app)
      .get('/api/v1/admin/dashboard/stats');

    expect(response.status).toBe(401);
  });
});
