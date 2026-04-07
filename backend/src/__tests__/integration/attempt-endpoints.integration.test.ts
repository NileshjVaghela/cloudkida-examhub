import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Attempt Endpoints Integration Tests', () => {
  let adminToken: string;
  let userToken: string;
  let user2Token: string;
  let examId: string;
  let questionId: string;
  let userId: string;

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

    // Create regular users
    const userRegisterRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'user@test.com', password: 'password123' });
    userToken = userRegisterRes.body.token;
    userId = userRegisterRes.body.user.id;

    const user2RegisterRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'user2@test.com', password: 'password123' });
    user2Token = user2RegisterRes.body.token;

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

    // Create test question
    const questionRes = await request(app)
      .post(`/api/v1/exams/${examId}/questions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 10
      });
    questionId = questionRes.body.question.id;
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    // Clean up attempts before each test
    await executeQuery('DELETE FROM attempt_answers');
    await executeQuery('DELETE FROM exam_attempts');
  });

  describe('Complete Exam Taking Flow', () => {
    it('should complete full exam taking workflow', async () => {
      // Step 1: Start attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(startRes.status).toBe(201);
      expect(startRes.body.attempt).toHaveProperty('id');
      expect(startRes.body.attempt.status).toBe('in_progress');
      const attemptId = startRes.body.attempt.id;

      // Step 2: Get attempt details
      const detailsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(detailsRes.status).toBe(200);
      expect(detailsRes.body.attempt.id).toBe(attemptId);

      // Step 3: Save answers
      const saveRes = await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 1
          }]
        });

      expect(saveRes.status).toBe(200);
      expect(saveRes.body.message).toBe('Answers saved successfully');

      // Step 4: Submit attempt
      const submitRes = await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.attempt.status).toBe('submitted');

      // Step 5: Get results
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.results).toHaveProperty('totalScore');
      expect(resultsRes.body.results).toHaveProperty('percentage');
      expect(resultsRes.body.results.totalScore).toBe(10); // Correct answer
    });

    it('should handle exam taking with wrong answers', async () => {
      // Start attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      // Save wrong answer
      await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 0 // Wrong answer
          }]
        });

      // Submit attempt
      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Get results
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.results.totalScore).toBe(0); // Wrong answer
      expect(resultsRes.body.results.passStatus).toBe('fail');
    });
  });

  describe('Answer Saving and Modification', () => {
    it('should save and modify answers before submission', async () => {
      // Start attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      // Save initial answer
      const save1Res = await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 0
          }]
        });
      expect(save1Res.status).toBe(200);

      // Modify answer
      const save2Res = await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 1
          }]
        });
      expect(save2Res.status).toBe(200);

      // Submit attempt
      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Verify final answer was used
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(resultsRes.body.results.totalScore).toBe(10); // Should use modified answer
    });

    it('should not allow answer modification after submission', async () => {
      // Start and submit attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Try to save answers after submission
      const saveRes = await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 1
          }]
        });

      expect(saveRes.status).toBe(400);
      expect(saveRes.body.error).toContain('Cannot save answers for a completed attempt');
    });

    it('should validate answer data', async () => {
      // Start attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      // Try to save invalid answer (out of range)
      const saveRes = await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 5 // Invalid index
          }]
        });

      expect(saveRes.status).toBe(400);
    });
  });

  describe('Duplicate Attempt Prevention', () => {
    it('should prevent duplicate active attempts', async () => {
      // Start first attempt
      const start1Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(start1Res.status).toBe(201);

      // Try to start second attempt
      const start2Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(start2Res.status).toBe(409);
      expect(start2Res.body.error).toContain('already has an active attempt');
    });

    it('should allow new attempt after submission', async () => {
      // Start and submit first attempt
      const start1Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = start1Res.body.attempt.id;

      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Start second attempt
      const start2Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(start2Res.status).toBe(201);
      expect(start2Res.body.attempt.id).not.toBe(attemptId);
    });

    it('should allow different users to have concurrent attempts', async () => {
      // User 1 starts attempt
      const start1Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(start1Res.status).toBe(201);

      // User 2 starts attempt
      const start2Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${user2Token}`);
      expect(start2Res.status).toBe(201);

      expect(start1Res.body.attempt.id).not.toBe(start2Res.body.attempt.id);
    });
  });

  describe('Results Retrieval', () => {
    it('should get results for submitted attempt', async () => {
      // Complete an attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      await request(app)
        .put(`/api/v1/attempts/${attemptId}/answers`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          answers: [{
            questionId: questionId,
            selectedAnswerIndex: 1
          }]
        });

      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Get results
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.results).toHaveProperty('attemptId', attemptId);
      expect(resultsRes.body.results).toHaveProperty('totalScore', 10);
      expect(resultsRes.body.results).toHaveProperty('maxScore', 10);
      expect(resultsRes.body.results).toHaveProperty('percentage', 100);
      expect(resultsRes.body.results).toHaveProperty('passStatus', 'pass');
      expect(resultsRes.body.results.questionResults).toHaveLength(1);
    });

    it('should not allow results for incomplete attempt', async () => {
      // Start but don't submit attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(resultsRes.status).toBe(400);
      expect(resultsRes.body.error).toContain('Results not available for incomplete attempts');
    });

    it('should allow admin to view any attempt results', async () => {
      // User completes attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Admin views results
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.results.attemptId).toBe(attemptId);
    });

    it('should not allow user to view other user attempts', async () => {
      // User 1 completes attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // User 2 tries to view User 1's results
      const resultsRes = await request(app)
        .get(`/api/v1/attempts/${attemptId}/results`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(resultsRes.status).toBe(403);
      expect(resultsRes.body.error).toBe('Access denied');
    });
  });

  describe('User Attempt History', () => {
    it('should get user attempt history', async () => {
      // Create multiple attempts
      const attempt1Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      await request(app)
        .post(`/api/v1/attempts/${attempt1Res.body.attempt.id}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      const attempt2Res = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      await request(app)
        .post(`/api/v1/attempts/${attempt2Res.body.attempt.id}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Get attempt history
      const historyRes = await request(app)
        .get(`/api/v1/users/${userId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.attempts).toHaveLength(2);
    });

    it('should filter attempts by exam', async () => {
      // Get attempts for specific exam
      const historyRes = await request(app)
        .get(`/api/v1/users/${userId}/attempts?examId=${examId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.attempts).toBeDefined();
    });

    it('should allow admin to view any user attempts', async () => {
      const historyRes = await request(app)
        .get(`/api/v1/users/${userId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.attempts).toBeDefined();
    });

    it('should not allow user to view other user attempts', async () => {
      const historyRes = await request(app)
        .get(`/api/v1/users/${userId}/attempts`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(historyRes.status).toBe(403);
      expect(historyRes.body.error).toBe('Access denied');
    });
  });

  describe('Authentication and Authorization', () => {
    it('should require authentication for all attempt endpoints', async () => {
      const endpoints = [
        { method: 'post', path: `/api/v1/exams/${examId}/attempts` },
        { method: 'get', path: '/api/v1/attempts/test-id' },
        { method: 'put', path: '/api/v1/attempts/test-id/answers' },
        { method: 'post', path: '/api/v1/attempts/test-id/submit' },
        { method: 'get', path: '/api/v1/attempts/test-id/results' },
        { method: 'get', path: `/api/v1/users/${userId}/attempts` }
      ];

      for (const endpoint of endpoints) {
        const response = await (request(app) as any)[endpoint.method](endpoint.path);
        expect(response.status).toBe(401);
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle non-existent exam', async () => {
      const response = await request(app)
        .post('/api/v1/exams/non-existent-id/attempts')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Exam not found');
    });

    it('should handle non-existent attempt', async () => {
      const response = await request(app)
        .get('/api/v1/attempts/non-existent-id')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Attempt not found');
    });

    it('should handle double submission', async () => {
      // Start attempt
      const startRes = await request(app)
        .post(`/api/v1/exams/${examId}/attempts`)
        .set('Authorization', `Bearer ${userToken}`);
      const attemptId = startRes.body.attempt.id;

      // Submit once
      await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      // Try to submit again
      const submitRes = await request(app)
        .post(`/api/v1/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(submitRes.status).toBe(400);
      expect(submitRes.body.error).toContain('already submitted');
    });
  });
});
