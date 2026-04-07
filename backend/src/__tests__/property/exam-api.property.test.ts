/**
 * Property-based tests for exam API
 * Feature: mcq-exam-app
 * Tests Properties 11, 12
 */

import * as fc from 'fast-check';
import { randomUUID } from 'crypto';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
  createTestExam,
} from '../helpers/database.helper';
import { attemptRepository } from '../../repositories/AttemptRepository';
import { examService } from '../../services/ExamService';
import { ExamStatus, UserRole } from '../../models';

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

// Custom arbitraries for generating valid test data
const examArbitrary = () =>
  fc.record({
    title: fc.string({ minLength: 5, maxLength: 50 }).filter(s => /^[a-zA-Z0-9\s]+$/.test(s.trim()) && s.trim().length >= 5),
    description: fc.string({ minLength: 15, maxLength: 200 }).filter(s => /^[a-zA-Z0-9\s.,!?]+$/.test(s.trim()) && s.trim().length >= 15),
    durationMinutes: fc.integer({ min: 5, max: 300 }),
    maxMarks: fc.integer({ min: 1, max: 1000 }),
  });

describe('Exam API Property Tests', () => {
  // Feature: mcq-exam-app, Property 11: Published exams are visible to users
  test('Property 11: Published exams are visible to users', async () => {
    const testId = randomUUID();
    
    // Create admin and regular user with unique emails
    const adminUser = await createTestUser({
      email: `admin-${testId}@test.com`,
      passwordHash: 'hashed_password',
      role: UserRole.ADMIN,
    });
    const regularUser = await createTestUser({
      email: `user-${testId}@test.com`,
      passwordHash: 'hashed_password',
      role: UserRole.USER,
    });

    // Use adminUser and regularUser to avoid unused variable warnings
    expect(adminUser.role).toBe(UserRole.ADMIN);
    expect(regularUser.role).toBe(UserRole.USER);

    // Create a simple test exam
    const exam = await createTestExam({
      title: `Test Exam ${testId.substring(0, 8)}`,
      description: `This is a test exam description`,
      durationMinutes: 60,
      maxMarks: 100,
    });
    
    // Test unpublished exam first
    const unpublishedExams = await examService.getPublishedExams();
    expect(unpublishedExams.map(e => e.id)).not.toContain(exam.id);
    
    // Publish the exam
    await examService.publishExam(exam.id);

    // Get published exams for regular user
    const publishedExams = await examService.getPublishedExams();
    const publishedExamIds = publishedExams.map(e => e.id);

    // Property: Published exam should be visible to users
    expect(publishedExamIds).toContain(exam.id);

    // Property: Published exams should have status 'published'
    for (const publishedExam of publishedExams) {
      expect(publishedExam.status).toBe(ExamStatus.PUBLISHED);
    }
    
    // Test that we can get the exam by ID
    const retrievedExam = await examService.getExamById(exam.id);
    expect(retrievedExam.status).toBe(ExamStatus.PUBLISHED);
  });

  // Feature: mcq-exam-app, Property 12: Unpublishing preserves attempts
  test('Property 12: Unpublishing preserves attempts', async () => {
    await fc.assert(
      fc.asyncProperty(
        examArbitrary(),
        fc.integer({ min: 1, max: 5 }), // number of attempts
        async (examData, numAttempts) => {
          const testId = randomUUID();
          
          // Create admin and regular users with unique emails
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });

          // Use adminUser to avoid unused variable warning
          expect(adminUser.role).toBe(UserRole.ADMIN);

          const users = [];
          for (let i = 0; i < numAttempts; i++) {
            const user = await createTestUser({
              email: `user${i}-${testId}@test.com`,
              passwordHash: 'hashed_password',
              role: UserRole.USER,
            });
            users.push(user);
          }

          // Create and publish exam
          const exam = await createTestExam({
            ...examData,
          });
          await examService.publishExam(exam.id);

          // Create attempts for the published exam
          const attemptIds = [];
          for (let i = 0; i < numAttempts; i++) {
            const attempt = await attemptRepository.create(users[i].id, exam.id);
            attemptIds.push(attempt.id);
          }

          // Verify attempts exist before unpublishing
          const attemptsBeforeUnpublish = await attemptRepository.findByExamId(exam.id);
          expect(attemptsBeforeUnpublish).toHaveLength(numAttempts);

          // Unpublish the exam
          await examService.unpublishExam(exam.id);

          // Property: Unpublishing should preserve all attempts
          const attemptsAfterUnpublish = await attemptRepository.findByExamId(exam.id);
          expect(attemptsAfterUnpublish).toHaveLength(numAttempts);

          // Property: All attempt IDs should be preserved
          const attemptIdsAfter = attemptsAfterUnpublish.map(a => a.id).sort();
          expect(attemptIdsAfter).toEqual(attemptIds.sort());

          // Property: Attempt data should be unchanged
          for (const attempt of attemptsAfterUnpublish) {
            const originalAttempt = attemptsBeforeUnpublish.find(a => a.id === attempt.id);
            expect(attempt.userId).toBe(originalAttempt!.userId);
            expect(attempt.examId).toBe(originalAttempt!.examId);
            expect(attempt.status).toBe(originalAttempt!.status);
            expect(attempt.startedAt).toEqual(originalAttempt!.startedAt);
          }

          // Property: Exam should be unpublished but still exist
          const unpublishedExam = await examService.getExamById(exam.id);
          expect(unpublishedExam.status).toBe(ExamStatus.DRAFT);
          expect(unpublishedExam.id).toBe(exam.id);

          // Property: Unpublished exam should not be visible to regular users
          const publishedExams = await examService.getPublishedExams();
          const publishedExamIds = publishedExams.map(e => e.id);
          expect(publishedExamIds).not.toContain(exam.id);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Publishing and unpublishing is idempotent
  test('Property: Publishing and unpublishing operations are idempotent', async () => {
    await fc.assert(
      fc.asyncProperty(
        examArbitrary(),
        async (examData) => {
          const testId = randomUUID();
          
          // Create admin user with unique email
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });

          // Use adminUser to avoid unused variable warning
          expect(adminUser.role).toBe(UserRole.ADMIN);

          // Create exam
          const exam = await createTestExam({
            ...examData,
          });

          // Property: Multiple publish operations should be idempotent
          await examService.publishExam(exam.id);
          const firstPublish = await examService.getExamById(exam.id);
          
          await examService.publishExam(exam.id);
          const secondPublish = await examService.getExamById(exam.id);
          
          expect(firstPublish.status).toBe(ExamStatus.PUBLISHED);
          expect(secondPublish.status).toBe(ExamStatus.PUBLISHED);
          // Note: updatedAt may differ by milliseconds due to database precision

          // Property: Multiple unpublish operations should be idempotent
          await examService.unpublishExam(exam.id);
          const firstUnpublish = await examService.getExamById(exam.id);
          
          await examService.unpublishExam(exam.id);
          const secondUnpublish = await examService.getExamById(exam.id);
          
          expect(firstUnpublish.status).toBe(ExamStatus.DRAFT);
          expect(secondUnpublish.status).toBe(ExamStatus.DRAFT);
          // Note: updatedAt may differ by milliseconds due to database precision
        }
      ),
      { numRuns: 50 }
    );
  });
});
