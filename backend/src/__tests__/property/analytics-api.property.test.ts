import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
  createTestExam,
} from '../helpers/database.helper';
import { AnalyticsService } from '../../services/AnalyticsService';
import { QuestionService } from '../../services/QuestionService';
import { AttemptService } from '../../services/AttemptService';
import { EvaluationService } from '../../services/EvaluationService';
import { UserRole } from '../../models';

// Service instances
const analyticsService = new AnalyticsService();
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

describe('Analytics API Property Tests', () => {
  // Feature: mcq-exam-app, Property 33: Admin analytics accuracy
  test('Property 33: Admin analytics accuracy', async () => {
    // Create a single user and exam for testing
    const user = await createTestUser({
      email: 'test-user@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });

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

    // Start and complete an attempt
    const attempt = await attemptService.startAttempt(user.id, exam.id);
    await attemptService.saveAnswers(attempt.id, {
      answers: [{
        questionId: question.id,
        selectedAnswerIndex: 1, // Correct answer
      }]
    });
    await attemptService.submitAttempt(attempt.id);
    await evaluationService.evaluateAttempt(attempt.id);

    // Get dashboard stats
    const dashboardStats = await analyticsService.getDashboardStats();

    // Property: Dashboard stats should accurately reflect the data
    expect(dashboardStats.totalExams).toBe(1);
    expect(dashboardStats.totalUsers).toBe(1);
    expect(dashboardStats.totalAttempts).toBe(1);
    expect(dashboardStats.totalQuestions).toBe(1);
    expect(dashboardStats.completionRate).toBe(100);
    expect(dashboardStats.averageScore).toBe(100); // Correct answer = 100%

    // Get exam analytics
    const examAnalytics = await analyticsService.getExamAnalytics(exam.id);
    expect(examAnalytics.totalAttempts).toBe(1);
    expect(examAnalytics.completedAttempts).toBe(1);
    expect(examAnalytics.passedAttempts).toBe(1);
    expect(examAnalytics.failedAttempts).toBe(0);
    expect(examAnalytics.averageScore).toBe(100);
  });

  // Feature: mcq-exam-app, Property 34: Exam analytics accuracy for multiple attempts
  test('Property 34: Exam analytics accuracy for multiple attempts', async () => {
    // Create user and exam
    const user = await createTestUser({
      email: 'test-user@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });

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

    // Create 3 attempts: 2 correct, 1 incorrect
    const attempts = [];
    const correctAnswers = [true, false, true]; // Pattern: correct, incorrect, correct

    for (let i = 0; i < 3; i++) {
      const attempt = await attemptService.startAttempt(user.id, exam.id);
      
      await attemptService.saveAnswers(attempt.id, {
        answers: [{
          questionId: question.id,
          selectedAnswerIndex: correctAnswers[i] ? 1 : 0,
        }]
      });

      await attemptService.submitAttempt(attempt.id);
      const results = await evaluationService.evaluateAttempt(attempt.id);
      attempts.push(results);
    }

    // Get exam analytics
    const examAnalytics = await analyticsService.getExamAnalytics(exam.id);

    // Property: Exam analytics should be accurate
    expect(examAnalytics.totalAttempts).toBe(3);
    expect(examAnalytics.completedAttempts).toBe(3);
    expect(examAnalytics.passedAttempts).toBe(2); // 2 correct answers
    expect(examAnalytics.failedAttempts).toBe(1); // 1 incorrect answer

    // Property: Average score should be accurate (2 * 100 + 1 * 0) / 3 = 66.67
    const expectedAverageScore = (100 + 0 + 100) / 3;
    expect(Math.abs(examAnalytics.averageScore - expectedAverageScore)).toBeLessThan(0.01);

    // Property: Passed and failed attempts should sum to completed attempts
    expect(examAnalytics.passedAttempts + examAnalytics.failedAttempts).toBe(3);
  });

  // Feature: mcq-exam-app, Property 35: Analytics data consistency
  test('Property 35: Analytics data consistency', async () => {
    // Create user (needed for user count)
    await createTestUser({
      email: 'test-user@test.com',
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });

    // Create 2 exams
    const exam1 = await createTestExam({
      title: 'Test Exam 1',
      description: 'Test exam 1 description',
      durationMinutes: 60,
      maxMarks: 10,
    });

    const exam2 = await createTestExam({
      title: 'Test Exam 2',
      description: 'Test exam 2 description',
      durationMinutes: 90,
      maxMarks: 20,
    });

    // Add questions to both exams
    await questionService.createQuestion({
      examId: exam1.id,
      questionText: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswerIndex: 1,
      marks: 10,
    });

    await questionService.createQuestion({
      examId: exam2.id,
      questionText: 'What is 3 + 3?',
      options: ['5', '6', '7', '8'],
      correctAnswerIndex: 1,
      marks: 20,
    });

    // Get initial stats (no attempts yet)
    const initialStats = await analyticsService.getDashboardStats();

    // Property: Initial stats should reflect created data
    expect(initialStats.totalExams).toBe(2);
    expect(initialStats.totalUsers).toBe(1);
    expect(initialStats.totalAttempts).toBe(0);
    expect(initialStats.totalQuestions).toBe(2);
    expect(initialStats.completionRate).toBe(0);
    expect(initialStats.averageScore).toBe(0);
  });
});
