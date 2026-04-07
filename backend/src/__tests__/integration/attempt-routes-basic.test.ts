import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Attempt Routes Basic Test', () => {
  let userToken: string;
  let examId: string;
  let questionId: string;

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
    const adminToken = adminLoginRes.body.token;

    // Create regular user
    const userRegisterRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'user@test.com', password: 'password123' });
    userToken = userRegisterRes.body.token;

    // Create test exam
    const examRes = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60
      });
    examId = examRes.body.exam.id;

    // Publish the exam
    await request(app)
      .patch(`/api/v1/exams/${examId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);

    // Create a test question
    const questionRes = await request(app)
      .post(`/api/v1/exams/${examId}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 5
      });
    questionId = questionRes.body.question.id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up attempts before each test
    await executeQuery('DELETE FROM exam_attempts');
    await executeQuery('DELETE FROM attempt_answers');
  });

  it('should start an exam attempt', async () => {
    const response = await request(app)
      .post(`/api/v1/exams/${examId}/attempts`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(201);
    expect(response.body.attempt).toHaveProperty('id');
    expect(response.body.attempt.examId).toBe(examId);
    expect(response.body.attempt.status).toBe('in_progress');
  });

  it('should get attempt details', async () => {
    // Start an attempt first
    const startRes = await request(app)
      .post(`/api/v1/exams/${examId}/attempts`)
      .set('Authorization', `Bearer ${userToken}`);
    const attemptId = startRes.body.attempt.id;

    const response = await request(app)
      .get(`/api/v1/attempts/${attemptId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.attempt.id).toBe(attemptId);
  });

  it('should save answers during attempt', async () => {
    // Start an attempt first
    const startRes = await request(app)
      .post(`/api/v1/exams/${examId}/attempts`)
      .set('Authorization', `Bearer ${userToken}`);
    const attemptId = startRes.body.attempt.id;

    const response = await request(app)
      .put(`/api/v1/attempts/${attemptId}/answers`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        answers: [
          {
            questionId: questionId,
            selectedAnswerIndex: 1
          }
        ]
      });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Answers saved successfully');
  });

  it('should submit attempt', async () => {
    // Start an attempt first
    const startRes = await request(app)
      .post(`/api/v1/exams/${examId}/attempts`)
      .set('Authorization', `Bearer ${userToken}`);
    const attemptId = startRes.body.attempt.id;

    const response = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.attempt.status).toBe('submitted');
  });

  it('should require authentication', async () => {
    const response = await request(app)
      .post(`/api/v1/exams/${examId}/attempts`);

    expect(response.status).toBe(401);
  });
});
