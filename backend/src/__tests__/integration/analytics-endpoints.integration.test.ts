import request from 'supertest';
import app from '../../app';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
  createTestExam,
} from '../helpers/database.helper';
import { QuestionService } from '../../services/QuestionService';
import { AttemptService } from '../../services/AttemptService';
import { EvaluationService } from '../../services/EvaluationService';
import { UserRole } from '../../models';
import { generateToken } from '../../utils/jwt';

// Service instances
const questionService = new QuestionService();
const attemptService = new AttemptService();
const evaluationService = new EvaluationService();

// Setup and teardown
beforeAll(async () => {
  await setupTestDatabase();
}, 30000);

afterAll(async () => {
  await teardownTestDatabase();
}, 10000);

beforeEach(async () => {
  await clearAllTables();
});

describe('Analytics Endpoints Integration Tests', () => {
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

  describe('GET /api/v1/admin/dashboard/stats', () => {
    it('should return dashboard statistics for admin', async () => {
      // Create test data
      const exam = await createTestExam({
        title: 'Test Exam',
        description: 'Test exam description',
        durationMinutes: 60,
        maxMarks: 10,
      });

      const question = await questionService.createQuestion({
        examId: exam.id,
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 10,
      });

      // Create and complete an attempt
      const user = await createTestUser({
        email: 'test-user@test.com',
        passwordHash: 'hashed_password',
        role: UserRole.USER,
      });

      const attempt = await attemptService.startAttempt(user.id, exam.id);
      await attemptService.saveAnswers(attempt.id, {
        answers: [{
          questionId: question.id,
          selectedAnswerIndex: 1, // Correct answer
        }]
      });
      await attemptService.submitAttempt(attempt.id);
      await evaluationService.evaluateAttempt(attempt.id);

      const response = await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.stats).toMatchObject({
        totalExams: 1,
        totalUsers: 3, // admin + user + test-user
        totalAttempts: 1,
        totalQuestions: 1,
        completionRate: 100,
        averageScore: 100,
      });

      expect(response.body.stats.recentAttempts).toBeDefined();
      expect(response.body.stats.recentUsers).toBeDefined();
    });

    it('should deny access to non-admin users', async () => {
      await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .expect(401);
    });
  });

  describe('GET /api/v1/admin/exams/:id/analytics', () => {
    it('should return exam analytics for admin', async () => {
      // Create test data
      const exam = await createTestExam({
        title: 'Test Exam',
        description: 'Test exam description',
        durationMinutes: 60,
        maxMarks: 20,
      });

      // Create 2 questions
      const question1 = await questionService.createQuestion({
        examId: exam.id,
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const question2 = await questionService.createQuestion({
        examId: exam.id,
        questionText: 'What is 3 + 3?',
        options: ['5', '6', '7', '8'],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const user = await createTestUser({
        email: 'test-user@test.com',
        passwordHash: 'hashed_password',
        role: UserRole.USER,
      });

      // Create 3 attempts with different scores
      const attemptScenarios = [
        { q1Correct: true, q2Correct: true },   // 100% - Pass
        { q1Correct: true, q2Correct: false },  // 50% - Pass
        { q1Correct: false, q2Correct: false }, // 0% - Fail
      ];

      for (const scenario of attemptScenarios) {
        const attempt = await attemptService.startAttempt(user.id, exam.id);
        
        await attemptService.saveAnswers(attempt.id, {
          answers: [
            {
              questionId: question1.id,
              selectedAnswerIndex: scenario.q1Correct ? 1 : 0,
            },
            {
              questionId: question2.id,
              selectedAnswerIndex: scenario.q2Correct ? 1 : 0,
            }
          ]
        });

        await attemptService.submitAttempt(attempt.id);
        await evaluationService.evaluateAttempt(attempt.id);
      }

      const response = await request(app)
        .get(`/api/v1/admin/exams/${exam.id}/analytics`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.analytics).toMatchObject({
        examId: exam.id,
        examTitle: 'Test Exam',
        totalAttempts: 3,
        completedAttempts: 3,
        passedAttempts: 2, // 100% and 50% scores
        failedAttempts: 1, // 0% score
        averageScore: 50,  // (100 + 50 + 0) / 3 = 50
      });

      expect(response.body.analytics.questionAnalytics).toBeDefined();
      expect(Array.isArray(response.body.analytics.questionAnalytics)).toBe(true);
    });

    it('should return 404 for non-existent exam', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';
      
      await request(app)
        .get(`/api/v1/admin/exams/${nonExistentId}/analytics`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });

    it('should deny access to non-admin users', async () => {
      const exam = await createTestExam({
        title: 'Test Exam',
        description: 'Test exam description',
        durationMinutes: 60,
        maxMarks: 10,
      });

      await request(app)
        .get(`/api/v1/admin/exams/${exam.id}/analytics`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('should require authentication', async () => {
      const exam = await createTestExam({
        title: 'Test Exam',
        description: 'Test exam description',
        durationMinutes: 60,
        maxMarks: 10,
      });

      await request(app)
        .get(`/api/v1/admin/exams/${exam.id}/analytics`)
        .expect(401);
    });
  });

  describe('Dashboard statistics calculation', () => {
    it('should calculate statistics correctly with multiple exams and users', async () => {
      // Create 2 exams
      const exam1 = await createTestExam({
        title: 'Math Exam',
        description: 'Mathematics test',
        durationMinutes: 60,
        maxMarks: 10,
      });

      const exam2 = await createTestExam({
        title: 'Science Exam',
        description: 'Science test',
        durationMinutes: 90,
        maxMarks: 20,
      });

      // Add questions to both exams
      const mathQuestion = await questionService.createQuestion({
        examId: exam1.id,
        questionText: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const scienceQuestion = await questionService.createQuestion({
        examId: exam2.id,
        questionText: 'What is H2O?',
        options: ['Hydrogen', 'Water', 'Oxygen', 'Carbon'],
        correctAnswerIndex: 1,
        marks: 20,
      });

      // Create 2 test users
      const user1 = await createTestUser({
        email: 'student1@test.com',
        passwordHash: 'hashed_password',
        role: UserRole.USER,
      });

      const user2 = await createTestUser({
        email: 'student2@test.com',
        passwordHash: 'hashed_password',
        role: UserRole.USER,
      });

      // User1 takes math exam (correct answer)
      const attempt1 = await attemptService.startAttempt(user1.id, exam1.id);
      await attemptService.saveAnswers(attempt1.id, {
        answers: [{ questionId: mathQuestion.id, selectedAnswerIndex: 1 }]
      });
      await attemptService.submitAttempt(attempt1.id);
      await evaluationService.evaluateAttempt(attempt1.id);

      // User2 takes science exam (incorrect answer)
      const attempt2 = await attemptService.startAttempt(user2.id, exam2.id);
      await attemptService.saveAnswers(attempt2.id, {
        answers: [{ questionId: scienceQuestion.id, selectedAnswerIndex: 0 }]
      });
      await attemptService.submitAttempt(attempt2.id);
      await evaluationService.evaluateAttempt(attempt2.id);

      const response = await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.stats).toMatchObject({
        totalExams: 2,
        totalUsers: 4, // admin + user + user1 + user2
        totalAttempts: 2,
        totalQuestions: 2,
        completionRate: 100, // Both attempts completed
        averageScore: 50,    // (100 + 0) / 2 = 50
      });
    });

    it('should handle zero attempts correctly', async () => {
      // Create exam but no attempts
      await createTestExam({
        title: 'Empty Exam',
        description: 'No attempts yet',
        durationMinutes: 60,
        maxMarks: 10,
      });

      const response = await request(app)
        .get('/api/v1/admin/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.stats).toMatchObject({
        totalExams: 1,
        totalUsers: 2, // admin + user
        totalAttempts: 0,
        completionRate: 0,
        averageScore: 0,
      });
    });
  });
});
