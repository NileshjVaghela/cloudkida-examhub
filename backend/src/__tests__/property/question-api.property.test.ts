/**
 * Property-based tests for question API
 * Feature: mcq-exam-app
 * Tests Properties 16, 17, 18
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
import { questionService } from '../../services/QuestionService';
import { UserRole } from '../../models';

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
const validQuestionArbitrary = () =>
  fc.record({
    questionText: fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length >= 10),
    options: fc.tuple(
      fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
      fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
      fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
      fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1)
    ),
    correctAnswerIndex: fc.integer({ min: 0, max: 3 }),
    marks: fc.integer({ min: 1, max: 100 }),
  });

describe('Question API Property Tests', () => {
  // Feature: mcq-exam-app, Property 16: Four options constraint
  test('Property 16: Four options constraint', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 10 }).filter(n => n !== 4), // Any number except 4
        fc.string({ minLength: 10, maxLength: 500 }),
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 1, max: 100 }),
        async (optionCount, questionText, correctAnswerIndex, marks) => {
          const testId = randomUUID();
          
          // Create admin user and exam
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });
          expect(adminUser.role).toBe(UserRole.ADMIN);
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Generate options array with wrong count
          const options = Array(optionCount).fill(0).map((_, i) => `Option ${i + 1}`);
          
          // Property: Questions with non-4 options should be rejected
          try {
            await questionService.createQuestion({
              examId: exam.id,
              questionText,
              options: options as any, // Force type to test validation
              correctAnswerIndex: Math.min(correctAnswerIndex, optionCount - 1),
              marks
            });
            
            // If we reach here, the validation failed
            expect(true).toBe(false); // Force failure
          } catch (error) {
            // Property: Should throw error about exactly 4 options
            expect(error instanceof Error).toBe(true);
            if (error instanceof Error) {
              expect(error.message).toContain('exactly 4 options');
            }
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: mcq-exam-app, Property 17: Correct answer index validation
  test('Property 17: Correct answer index validation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length >= 10), // Valid question text
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1)
        ), // Valid options
        fc.integer({ min: -10, max: 20 }).filter(n => n < 0 || n > 3), // Invalid indices
        fc.integer({ min: 1, max: 100 }), // Valid marks
        async (questionText, options, invalidIndex, marks) => {
          const testId = randomUUID();
          
          // Create admin user and exam
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });
          expect(adminUser.role).toBe(UserRole.ADMIN);
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Property: Invalid correct answer indices should be rejected
          try {
            await questionService.createQuestion({
              examId: exam.id,
              questionText: questionText,
              options: options,
              correctAnswerIndex: invalidIndex,
              marks: marks
            });
            
            // If we reach here, the validation failed
            expect(true).toBe(false); // Force failure
          } catch (error) {
            // Property: Should throw error about correct answer index range
            expect(error instanceof Error).toBe(true);
            if (error instanceof Error) {
              expect(error.message).toContain('Correct answer index must be between 0 and 3');
            }
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: mcq-exam-app, Property 18: Question marks validation
  test('Property 18: Question marks validation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length >= 10), // Valid question text
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1),
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length >= 1)
        ), // Valid options
        fc.integer({ min: 0, max: 3 }), // Valid correct answer index
        fc.oneof(
          fc.integer({ min: -100, max: 0 }), // Non-positive marks
          fc.float({ min: Math.fround(0.1), max: Math.fround(10.9) }) // Non-integer marks
        ),
        async (questionText, options, correctAnswerIndex, invalidMarks) => {
          const testId = randomUUID();
          
          // Create admin user and exam
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });
          expect(adminUser.role).toBe(UserRole.ADMIN);
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Property: Invalid marks should be rejected
          try {
            await questionService.createQuestion({
              examId: exam.id,
              questionText: questionText,
              options: options,
              correctAnswerIndex: correctAnswerIndex,
              marks: invalidMarks
            });
            
            // If we reach here, the validation failed
            expect(true).toBe(false); // Force failure
          } catch (error) {
            // Property: Should throw error about marks validation
            expect(error instanceof Error).toBe(true);
            if (error instanceof Error) {
              expect(error.message).toMatch(/Question marks must be (positive|an integer)/);
            }
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  // Additional property: Valid questions should be created successfully
  test('Property: Valid questions are created successfully', async () => {
    await fc.assert(
      fc.asyncProperty(
        validQuestionArbitrary(),
        async (questionData) => {
          const testId = randomUUID();
          
          // Create admin user and exam
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });
          expect(adminUser.role).toBe(UserRole.ADMIN);
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Property: Valid questions should be created without errors
          const question = await questionService.createQuestion({
            examId: exam.id,
            questionText: questionData.questionText,
            options: questionData.options,
            correctAnswerIndex: questionData.correctAnswerIndex,
            marks: questionData.marks
          });

          // Property: Created question should have all required properties
          expect(question.id).toBeDefined();
          expect(question.examId).toBe(exam.id);
          expect(question.questionText).toBe(questionData.questionText);
          expect(question.options).toEqual(questionData.options);
          expect(question.correctAnswerIndex).toBe(questionData.correctAnswerIndex);
          expect(question.marks).toBe(questionData.marks);
          expect(question.createdAt).toBeDefined();
          expect(question.updatedAt).toBeDefined();

          // Property: Question should be retrievable
          const retrievedQuestion = await questionService.getQuestionById(question.id);
          expect(retrievedQuestion.id).toBe(question.id);
          expect(retrievedQuestion.questionText).toBe(questionData.questionText);
        }
      ),
      { numRuns: 30 }
    );
  });

  // Additional property: Question updates preserve constraints
  test('Property: Question updates preserve validation constraints', async () => {
    await fc.assert(
      fc.asyncProperty(
        validQuestionArbitrary(),
        validQuestionArbitrary(),
        async (initialData, updateData) => {
          const testId = randomUUID();
          
          // Create admin user and exam
          const adminUser = await createTestUser({
            email: `admin-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.ADMIN,
          });
          expect(adminUser.role).toBe(UserRole.ADMIN);
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Create initial question
          const question = await questionService.createQuestion({
            examId: exam.id,
            ...initialData
          });

          // Property: Valid updates should succeed
          const updatedQuestion = await questionService.updateQuestion(question.id, {
            questionText: updateData.questionText,
            options: updateData.options,
            correctAnswerIndex: updateData.correctAnswerIndex,
            marks: updateData.marks
          });

          // Property: Updated question should maintain all constraints
          expect(updatedQuestion.options).toHaveLength(4);
          expect(updatedQuestion.correctAnswerIndex).toBeGreaterThanOrEqual(0);
          expect(updatedQuestion.correctAnswerIndex).toBeLessThanOrEqual(3);
          expect(updatedQuestion.marks).toBeGreaterThan(0);
          expect(Number.isInteger(updatedQuestion.marks)).toBe(true);
          expect(Number.isInteger(updatedQuestion.correctAnswerIndex)).toBe(true);
        }
      ),
      { numRuns: 30 }
    );
  });
});
