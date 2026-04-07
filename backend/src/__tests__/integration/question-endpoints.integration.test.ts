import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Question Endpoints Integration Tests', () => {
  let adminToken: string;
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
    adminToken = adminLoginRes.body.token;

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
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up questions before each test
    await executeQuery('DELETE FROM questions');
  });

  describe('Question CRUD Operations', () => {
    it('should create question as admin', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is the capital of France?',
          options: ['London', 'Paris', 'Berlin', 'Madrid'],
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(201);
      expect(response.body.question).toHaveProperty('id');
      expect(response.body.question.questionText).toBe('What is the capital of France?');
      expect(response.body.question.options).toEqual(['London', 'Paris', 'Berlin', 'Madrid']);
      expect(response.body.question.correctAnswerIndex).toBe(1);
      expect(response.body.question.marks).toBe(5);
      questionId = response.body.question.id;
    });

    it('should not allow user to create question', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(403);
    });

    it('should get questions for exam', async () => {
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

    it('should allow user to get questions for exam', async () => {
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
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.questions).toHaveLength(1);
    });

    it('should get question by id as admin', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .get(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.question.id).toBe(questionId);
      expect(response.body.question.questionText).toBe('What is 2 + 2?');
    });

    it('should not allow user to get question by id', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .get(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('should update question as admin', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .put(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 3 + 3?',
          options: ['5', '6', '7', '8'],
          correctAnswerIndex: 1,
          marks: 10
        });

      expect(response.status).toBe(200);
      expect(response.body.question.questionText).toBe('What is 3 + 3?');
      expect(response.body.question.options).toEqual(['5', '6', '7', '8']);
      expect(response.body.question.marks).toBe(10);
    });

    it('should not allow user to update question', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .put(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          questionText: 'Updated question'
        });

      expect(response.status).toBe(403);
    });

    it('should delete question as admin', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .delete(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Question deleted successfully');

      // Verify question is deleted
      const getResponse = await request(app)
        .get(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(getResponse.status).toBe(404);
    });

    it('should not allow user to delete question', async () => {
      // Create a question first
      const createRes = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });
      questionId = createRes.body.question.id;

      const response = await request(app)
        .delete(`/api/v1/questions/${questionId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('Validation Errors', () => {
    it('should reject question with wrong number of options', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5'], // Only 3 options
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('exactly 4 options');
    });

    it('should reject question with invalid correct answer index', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 5, // Invalid index
          marks: 5
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Correct answer index must be between 0 and 3');
    });

    it('should reject question with invalid marks', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 0 // Invalid marks
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Question marks must be positive');
    });

    it('should reject question with empty question text', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: '', // Empty question text
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Question text is required');
    });

    it('should reject question with empty options', async () => {
      const response = await request(app)
        .post(`/api/v1/exams/${examId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '', '5', '6'], // Empty option
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('All options must be non-empty');
    });

    it('should reject question for non-existent exam', async () => {
      const response = await request(app)
        .post('/api/v1/exams/non-existent-id/questions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          questionText: 'What is 2 + 2?',
          options: ['3', '4', '5', '6'],
          correctAnswerIndex: 1,
          marks: 5
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Exam not found');
    });
  });

  describe('AI Question Generation', () => {
    it('should generate questions with AI as admin', async () => {
      const response = await request(app)
        .post('/api/v1/questions/generate-ai')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          examId: examId,
          topic: 'JavaScript basics',
          count: 2,
          difficulty: 'easy'
        });

      // Note: This might fail if AI service is not available
      // In that case, we expect a 503 status
      if (response.status === 201) {
        expect(response.body.questions).toHaveLength(2);
        expect(response.body.questions[0]).toHaveProperty('id');
        expect(response.body.questions[0]).toHaveProperty('questionText');
        expect(response.body.questions[0].options).toHaveLength(4);
      } else {
        expect(response.status).toBe(503);
        expect(response.body.error).toBe('AI service unavailable');
      }
    });

    it('should not allow user to generate AI questions', async () => {
      const response = await request(app)
        .post('/api/v1/questions/generate-ai')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          examId: examId,
          topic: 'JavaScript basics',
          count: 2,
          difficulty: 'easy'
        });

      expect(response.status).toBe(403);
    });

    it('should reject AI generation for non-existent exam', async () => {
      const response = await request(app)
        .post('/api/v1/questions/generate-ai')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          examId: 'non-existent-id',
          topic: 'JavaScript basics',
          count: 2,
          difficulty: 'easy'
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Exam not found');
    });
  });

  describe('Authentication and Authorization', () => {
    it('should require authentication for all question endpoints', async () => {
      const endpoints = [
        { method: 'get', path: `/api/v1/exams/${examId}/questions` },
        { method: 'post', path: `/api/v1/exams/${examId}/questions` },
        { method: 'get', path: '/api/v1/questions/test-id' },
        { method: 'put', path: '/api/v1/questions/test-id' },
        { method: 'delete', path: '/api/v1/questions/test-id' },
        { method: 'post', path: '/api/v1/questions/generate-ai' }
      ];

      for (const endpoint of endpoints) {
        const response = await (request(app) as any)[endpoint.method](endpoint.path);
        expect(response.status).toBe(401);
      }
    });

    it('should require admin role for admin-only endpoints', async () => {
      const adminEndpoints = [
        { 
          method: 'post', 
          path: `/api/v1/exams/${examId}/questions`,
          body: { questionText: 'Test?', options: ['A', 'B', 'C', 'D'], correctAnswerIndex: 0, marks: 5 }
        },
        { method: 'get', path: '/api/v1/questions/test-id' },
        { 
          method: 'put', 
          path: '/api/v1/questions/test-id',
          body: { questionText: 'Updated?' }
        },
        { method: 'delete', path: '/api/v1/questions/test-id' },
        { 
          method: 'post', 
          path: '/api/v1/questions/generate-ai',
          body: { examId: examId, topic: 'Test', count: 1, difficulty: 'easy' }
        }
      ];

      for (const endpoint of adminEndpoints) {
        const response = await (request(app) as any)[endpoint.method](endpoint.path)
          .set('Authorization', `Bearer ${userToken}`)
          .send(endpoint.body || {});
        expect(response.status).toBe(403);
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle non-existent question operations', async () => {
      const nonExistentId = 'non-existent-id';

      // Get non-existent question
      const getResponse = await request(app)
        .get(`/api/v1/questions/${nonExistentId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(getResponse.status).toBe(404);

      // Update non-existent question
      const updateResponse = await request(app)
        .put(`/api/v1/questions/${nonExistentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ questionText: 'Updated?' });
      expect(updateResponse.status).toBe(404);

      // Delete non-existent question
      const deleteResponse = await request(app)
        .delete(`/api/v1/questions/${nonExistentId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteResponse.status).toBe(404);
    });

    it('should handle questions for non-existent exam', async () => {
      const response = await request(app)
        .get('/api/v1/exams/non-existent-id/questions')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Exam not found');
    });
  });
});
