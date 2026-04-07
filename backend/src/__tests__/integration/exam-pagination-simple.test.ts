import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Exam Pagination Simple Test', () => {
  let adminToken: string;

  beforeAll(async () => {
    await initializeDatabase(getDatabaseConfig());

    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'simplepagadmin@example.com', password: 'password123' });
    
    const { executeQuery } = await import('../../database/connection');
    await executeQuery('UPDATE users SET role = ? WHERE email = ?', ['admin', 'simplepagadmin@example.com']);
    
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'simplepagadmin@example.com', password: 'password123' });
    adminToken = adminLoginRes.body.token;

    // Create a few exams
    await request(app)
      .post('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Exam 1', description: 'Desc 1', durationMinutes: 60 });
    
    await request(app)
      .post('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Exam 2', description: 'Desc 2', durationMinutes: 60 });
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should return exams with pagination metadata', async () => {
    const response = await request(app)
      .get('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`);

    console.log('Response status:', response.status);
    console.log('Response body:', JSON.stringify(response.body, null, 2));

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('exams');
    expect(response.body).toHaveProperty('pagination');
  });
});
