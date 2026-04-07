import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Exam Management Endpoints', () => {
  let adminToken: string;
  let userToken: string;
  let examId: string;

  beforeAll(async () => {
    await initializeDatabase(getDatabaseConfig());

    // Create and setup admin user
    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'admin@example.com', password: 'password123' });
    
    const { executeQuery } = await import('../../database/connection');
    await executeQuery('UPDATE users SET role = ? WHERE email = ?', ['admin', 'admin@example.com']);
    
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: 'password123' });
    adminToken = adminLoginRes.body.token;

    // Create regular user  
    const userRegisterRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'user2@example.com', password: 'password123' });
    userToken = userRegisterRes.body.token;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  describe('POST /api/v1/exams', () => {
    it('should create exam as admin', async () => {
      const response = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Test Exam',
          description: 'Test Description',
          durationMinutes: 60
        });

      expect(response.status).toBe(201);
      expect(response.body.exam).toHaveProperty('id');
      expect(response.body.exam.title).toBe('Test Exam');
      expect(response.body.exam.status).toBe('draft');
      examId = response.body.exam.id;
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Test Exam',
          description: 'Test Description',
          durationMinutes: 60
        });

      expect(response.status).toBe(403);
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .post('/api/v1/exams')
        .send({
          title: 'Test Exam',
          description: 'Test Description',
          durationMinutes: 60
        });

      expect(response.status).toBe(401);
    });

    it('should return 400 for invalid data', async () => {
      const response = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '',
          description: 'Test Description',
          durationMinutes: 60
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/exams', () => {
    it('should return all exams for admin', async () => {
      const response = await request(app)
        .get('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams).toBeDefined();
      expect(Array.isArray(response.body.exams)).toBe(true);
    });

    it('should return only published exams for user', async () => {
      const response = await request(app)
        .get('/api/v1/exams')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams).toBeDefined();
      expect(Array.isArray(response.body.exams)).toBe(true);
      // Should be empty since no exams are published yet
      expect(response.body.exams.length).toBe(0);
    });

    it('should return 401 without token', async () => {
      const response = await request(app).get('/api/v1/exams');
      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/exams/:id', () => {
    it('should return exam details for admin', async () => {
      const response = await request(app)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exam.id).toBe(examId);
    });

    it('should return 404 for draft exam accessed by user', async () => {
      const response = await request(app)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
    });

    it('should return 404 for non-existent exam', async () => {
      const response = await request(app)
        .get('/api/v1/exams/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/v1/exams/:id', () => {
    it('should update exam as admin', async () => {
      const response = await request(app)
        .put(`/api/v1/exams/${examId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Updated Exam Title' });

      expect(response.status).toBe(200);
      expect(response.body.exam.title).toBe('Updated Exam Title');
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .put(`/api/v1/exams/${examId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Updated Title' });

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent exam', async () => {
      const response = await request(app)
        .put('/api/v1/exams/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Updated Title' });

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/exams/:id/publish', () => {
    let publishExamId: string;

    beforeAll(async () => {
      const response = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Exam to Publish',
          description: 'Test Description',
          durationMinutes: 60
        });
      publishExamId = response.body.exam.id;
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .patch(`/api/v1/exams/${publishExamId}/publish`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('should publish exam as admin', async () => {
      const response = await request(app)
        .patch(`/api/v1/exams/${publishExamId}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exam.status).toBe('published');
    });

    it('should allow user to see published exam', async () => {
      const response = await request(app)
        .get(`/api/v1/exams/${publishExamId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exam.status).toBe('published');
    });
  });

  describe('PATCH /api/v1/exams/:id/unpublish', () => {
    let unpublishExamId: string;

    beforeAll(async () => {
      const createRes = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Exam to Unpublish',
          description: 'Test Description',
          durationMinutes: 60
        });
      unpublishExamId = createRes.body.exam.id;

      await request(app)
        .patch(`/api/v1/exams/${unpublishExamId}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);
    });

    it('should unpublish exam as admin', async () => {
      const response = await request(app)
        .patch(`/api/v1/exams/${unpublishExamId}/unpublish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exam.status).toBe('draft');
    });

    it('should hide unpublished exam from user', async () => {
      const response = await request(app)
        .get(`/api/v1/exams/${unpublishExamId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/exams/:id', () => {
    let deleteExamId: string;

    beforeAll(async () => {
      // Create a new exam for deletion test
      const response = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Exam to Delete',
          description: 'Test Description',
          durationMinutes: 60
        });
      deleteExamId = response.body.exam.id;
    });

    it('should return 403 for non-admin user', async () => {
      const response = await request(app)
        .delete(`/api/v1/exams/${deleteExamId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('should delete exam as admin', async () => {
      const response = await request(app)
        .delete(`/api/v1/exams/${deleteExamId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Exam deleted successfully');
    });

    it('should return 404 for deleted exam', async () => {
      const response = await request(app)
        .get(`/api/v1/exams/${deleteExamId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });
  });
});
