import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Question Routes Basic Test', () => {
  let adminToken: string;
  let examId: string;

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

    // Create a test exam
    const examRes = await request(app)
      .post('/api/v1/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60
      });
    examId = examRes.body.exam.id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up questions before each test
    await executeQuery('DELETE FROM questions');
  });

  it('should create a question', async () => {
    const response = await request(app)
      .post(`/api/v1/exams/${examId}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 5
      });

    expect(response.status).toBe(201);
    expect(response.body.question).toHaveProperty('id');
    expect(response.body.question.questionText).toBe('What is 2 + 2?');
    expect(response.body.question.correctAnswerIndex).toBe(1);
  });

  it('should get questions for an exam', async () => {
    // Create a question first
    await request(app)
      .post(`/api/v1/exams/${examId}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 5
      });

    const response = await request(app)
      .get(`/api/v1/exams/${examId}/questions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.questions).toHaveLength(1);
    expect(response.body.questions[0].questionText).toBe('What is 2 + 2?');
  });

  it('should require authentication', async () => {
    const response = await request(app)
      .get(`/api/v1/exams/${examId}/questions`);

    expect(response.status).toBe(401);
  });
});
