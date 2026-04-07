/**
 * Property-based tests for repository operations
 * Feature: mcq-exam-app
 * Tests Properties 6, 13, 22
 */

import * as fc from 'fast-check';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
  createTestExam,
} from '../helpers/database.helper';
import { examRepository } from '../../repositories/ExamRepository';
import { questionRepository } from '../../repositories/QuestionRepository';
import { attemptRepository } from '../../repositories/AttemptRepository';
import { ExamStatus, AttemptStatus } from '../../models';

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
    title: fc.string({ minLength: 3, maxLength: 200 }),
    description: fc.string({ minLength: 10, maxLength: 2000 }),
    durationMinutes: fc.integer({ min: 1, max: 300 }),
    maxMarks: fc.integer({ min: 0, max: 1000 }),
  });

const questionArbitrary = () =>
  fc.record({
    questionText: fc.string({ minLength: 10, maxLength: 1000 }),
    options: fc.tuple(
      fc.string({ minLength: 1, maxLength: 500 }),
      fc.string({ minLength: 1, maxLength: 500 }),
      fc.string({ minLength: 1, maxLength: 500 }),
      fc.string({ minLength: 1, maxLength: 500 })
    ),
    correctAnswerIndex: fc.integer({ min: 0, max: 3 }),
    marks: fc.integer({ min: 1, max: 100 }),
  });

describe('Property 6: Exam creation round-trip', () => {
  // Feature: mcq-exam-app, Property 6: Exam creation round-trip
  it('should preserve all exam data through create and retrieve', async () => {
    await fc.assert(
      fc.asyncProperty(examArbitrary(), async (examData) => {
        // Create exam
        const created = await examRepository.create(examData);

        // Verify creation returned correct data
        expect(created).toBeDefined();
        expect(created.id).toBeDefined();
        expect(created.title).toBe(examData.title);
        expect(created.description).toBe(examData.description);
        expect(created.durationMinutes).toBe(examData.durationMinutes);
        expect(created.maxMarks).toBe(examData.maxMarks);
        expect(created.status).toBe(ExamStatus.DRAFT);
        expect(created.createdAt).toBeInstanceOf(Date);
        expect(created.updatedAt).toBeInstanceOf(Date);

        // Retrieve exam
        const retrieved = await examRepository.findById(created.id);

        // Verify retrieved exam matches created exam
        expect(retrieved).toBeDefined();
        expect(retrieved!.id).toBe(created.id);
        expect(retrieved!.title).toBe(examData.title);
        expect(retrieved!.description).toBe(examData.description);
        expect(retrieved!.durationMinutes).toBe(examData.durationMinutes);
        expect(retrieved!.maxMarks).toBe(examData.maxMarks);
        expect(retrieved!.status).toBe(ExamStatus.DRAFT);
        
        // Verify timestamps are close (MySQL rounds to seconds, allow 1s difference)
        const createdTime = new Date(created.createdAt).getTime();
        const retrievedTime = new Date(retrieved!.createdAt).getTime();
        expect(Math.abs(retrievedTime - createdTime)).toBeLessThanOrEqual(1000);
      }),
      { numRuns: 100 }
    );
  });

  it('should handle exam creation with various valid inputs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 3, maxLength: 200 }),
        fc.string({ minLength: 10, maxLength: 2000 }),
        fc.integer({ min: 1, max: 300 }),
        fc.integer({ min: 0, max: 1000 }),
        async (title, description, durationMinutes, maxMarks) => {
          const examData = { title, description, durationMinutes, maxMarks };
          
          const created = await examRepository.create(examData);
          const retrieved = await examRepository.findById(created.id);

          expect(retrieved).toBeDefined();
          expect(retrieved!.title).toBe(title);
          expect(retrieved!.description).toBe(description);
          expect(retrieved!.durationMinutes).toBe(durationMinutes);
          expect(retrieved!.maxMarks).toBe(maxMarks);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve exam data after multiple operations', async () => {
    await fc.assert(
      fc.asyncProperty(examArbitrary(), async (examData) => {
        // Create exam
        const created = await examRepository.create(examData);

        // Retrieve multiple times
        const retrieved1 = await examRepository.findById(created.id);
        const retrieved2 = await examRepository.findById(created.id);
        const retrieved3 = await examRepository.findById(created.id);

        // All retrievals should return the same data
        expect(retrieved1).toEqual(retrieved2);
        expect(retrieved2).toEqual(retrieved3);
        expect(retrieved1!.title).toBe(examData.title);
        expect(retrieved1!.description).toBe(examData.description);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Property 13: Question creation round-trip', () => {
  // Feature: mcq-exam-app, Property 13: Question creation round-trip
  it('should preserve all question data through create and retrieve', async () => {
    await fc.assert(
      fc.asyncProperty(
        examArbitrary(),
        questionArbitrary(),
        async (examData, questionData) => {
          // Create exam first
          const exam = await examRepository.create(examData);

          // Create question
          const created = await questionRepository.create({
            examId: exam.id,
            questionText: questionData.questionText,
            options: questionData.options,
            correctAnswerIndex: questionData.correctAnswerIndex,
            marks: questionData.marks,
          });

          // Verify creation returned correct data
          expect(created).toBeDefined();
          expect(created.id).toBeDefined();
          expect(created.examId).toBe(exam.id);
          expect(created.questionText).toBe(questionData.questionText);
          expect(created.options).toEqual(questionData.options);
          expect(created.correctAnswerIndex).toBe(questionData.correctAnswerIndex);
          expect(created.marks).toBe(questionData.marks);
          expect(created.createdAt).toBeInstanceOf(Date);
          expect(created.updatedAt).toBeInstanceOf(Date);

          // Retrieve question
          const retrieved = await questionRepository.findById(created.id);

          // Verify retrieved question matches created question
          expect(retrieved).toBeDefined();
          expect(retrieved!.id).toBe(created.id);
          expect(retrieved!.examId).toBe(exam.id);
          expect(retrieved!.questionText).toBe(questionData.questionText);
          expect(retrieved!.options).toEqual(questionData.options);
          expect(retrieved!.correctAnswerIndex).toBe(questionData.correctAnswerIndex);
          expect(retrieved!.marks).toBe(questionData.marks);
          
          // Verify timestamps are close (MySQL rounds to seconds, allow 1s difference)
          const createdTime = new Date(created.createdAt).getTime();
          const retrievedTime = new Date(retrieved!.createdAt).getTime();
          expect(Math.abs(retrievedTime - createdTime)).toBeLessThanOrEqual(1000);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle question creation with various valid inputs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 1000 }),
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 })
        ),
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 1, max: 100 }),
        async (questionText, options, correctAnswerIndex, marks) => {
          // Create exam first
          const exam = await createTestExam();

          const created = await questionRepository.create({
            examId: exam.id,
            questionText,
            options,
            correctAnswerIndex,
            marks,
          });

          const retrieved = await questionRepository.findById(created.id);

          expect(retrieved).toBeDefined();
          expect(retrieved!.questionText).toBe(questionText);
          expect(retrieved!.options).toEqual(options);
          expect(retrieved!.correctAnswerIndex).toBe(correctAnswerIndex);
          expect(retrieved!.marks).toBe(marks);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve question data after multiple retrievals', async () => {
    await fc.assert(
      fc.asyncProperty(questionArbitrary(), async (questionData) => {
        // Create exam and question
        const exam = await createTestExam();
        const created = await questionRepository.create({
          examId: exam.id,
          ...questionData,
        });

        // Retrieve multiple times
        const retrieved1 = await questionRepository.findById(created.id);
        const retrieved2 = await questionRepository.findById(created.id);
        const retrieved3 = await questionRepository.findById(created.id);

        // All retrievals should return the same data
        expect(retrieved1).toEqual(retrieved2);
        expect(retrieved2).toEqual(retrieved3);
        expect(retrieved1!.questionText).toBe(questionData.questionText);
        expect(retrieved1!.options).toEqual(questionData.options);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly store and retrieve all four options', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 }),
          fc.string({ minLength: 1, maxLength: 500 })
        ),
        async (options) => {
          const exam = await createTestExam();
          const created = await questionRepository.create({
            examId: exam.id,
            questionText: 'Test question?',
            options,
            correctAnswerIndex: 0,
            marks: 10,
          });

          const retrieved = await questionRepository.findById(created.id);

          expect(retrieved!.options).toHaveLength(4);
          expect(retrieved!.options[0]).toBe(options[0]);
          expect(retrieved!.options[1]).toBe(options[1]);
          expect(retrieved!.options[2]).toBe(options[2]);
          expect(retrieved!.options[3]).toBe(options[3]);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Property 22: Starting an exam creates an attempt record', () => {
  // Feature: mcq-exam-app, Property 22: Starting an exam creates an attempt record
  it('should create attempt record with correct initial state', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        // Create user and exam
        const user = await createTestUser();
        const exam = await createTestExam({ status: ExamStatus.PUBLISHED });

        // Start exam attempt
        const created = await attemptRepository.create(user.id, exam.id);

        // Verify creation returned correct data
        expect(created).toBeDefined();
        expect(created.id).toBeDefined();
        expect(created.userId).toBe(user.id);
        expect(created.examId).toBe(exam.id);
        expect(created.startedAt).toBeInstanceOf(Date);
        expect(created.submittedAt).toBeNull();
        expect(created.status).toBe(AttemptStatus.IN_PROGRESS);
        expect(created.totalScore).toBeNull();
        expect(created.percentage).toBeNull();
        expect(created.createdAt).toBeInstanceOf(Date);

        // Retrieve attempt
        const retrieved = await attemptRepository.findById(created.id);

        // Verify retrieved attempt matches created attempt
        expect(retrieved).toBeDefined();
        expect(retrieved!.id).toBe(created.id);
        expect(retrieved!.userId).toBe(user.id);
        expect(retrieved!.examId).toBe(exam.id);
        expect(retrieved!.status).toBe(AttemptStatus.IN_PROGRESS);
        expect(retrieved!.submittedAt).toBeNull();
        expect(retrieved!.totalScore).toBeNull();
        expect(retrieved!.percentage).toBeNull();
      }),
      { numRuns: 100 }
    );
  });

  it('should create unique attempt records for different users', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }),
        async (userCount) => {
          // Create exam
          const exam = await createTestExam({ status: ExamStatus.PUBLISHED });

          // Create multiple users and attempts
          const attempts = [];
          for (let i = 0; i < userCount; i++) {
            const user = await createTestUser();
            const attempt = await attemptRepository.create(user.id, exam.id);
            attempts.push(attempt);
          }

          // Verify all attempts are unique
          const attemptIds = attempts.map(a => a.id);
          const uniqueIds = new Set(attemptIds);
          expect(uniqueIds.size).toBe(userCount);

          // Verify all attempts can be retrieved
          for (const attempt of attempts) {
            const retrieved = await attemptRepository.findById(attempt.id);
            expect(retrieved).toBeDefined();
            expect(retrieved!.id).toBe(attempt.id);
            expect(retrieved!.status).toBe(AttemptStatus.IN_PROGRESS);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should track attempt start time accurately', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const user = await createTestUser();
        const exam = await createTestExam({ status: ExamStatus.PUBLISHED });

        const beforeCreate = new Date();
        const created = await attemptRepository.create(user.id, exam.id);
        const afterCreate = new Date();

        // Start time should be between before and after (allow 1 second tolerance)
        expect(created.startedAt.getTime()).toBeGreaterThanOrEqual(beforeCreate.getTime() - 1000);
        expect(created.startedAt.getTime()).toBeLessThanOrEqual(afterCreate.getTime() + 1000);

        // Retrieved attempt should have same start time (MySQL rounds to seconds, allow 1s difference)
        const retrieved = await attemptRepository.findById(created.id);
        const createdTime = new Date(created.startedAt).getTime();
        const retrievedTime = new Date(retrieved!.startedAt).getTime();
        expect(Math.abs(retrievedTime - createdTime)).toBeLessThanOrEqual(1000);
      }),
      { numRuns: 100 }
    );
  });

  it('should allow multiple attempts for same user and exam over time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }),
        async (attemptCount) => {
          const user = await createTestUser();
          const exam = await createTestExam({ status: ExamStatus.PUBLISHED });

          const attempts = [];
          for (let i = 0; i < attemptCount; i++) {
            const attempt = await attemptRepository.create(user.id, exam.id);
            
            // Submit the attempt to allow creating another
            await attemptRepository.submit(attempt.id, false);
            
            attempts.push(attempt);
          }

          // Verify all attempts exist
          expect(attempts).toHaveLength(attemptCount);

          // Verify all attempts are for the same user and exam
          for (const attempt of attempts) {
            const retrieved = await attemptRepository.findById(attempt.id);
            expect(retrieved!.userId).toBe(user.id);
            expect(retrieved!.examId).toBe(exam.id);
          }

          // Verify attempts have different IDs
          const attemptIds = attempts.map(a => a.id);
          const uniqueIds = new Set(attemptIds);
          expect(uniqueIds.size).toBe(attemptCount);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should preserve attempt data through retrieval by different methods', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const user = await createTestUser();
        const exam = await createTestExam({ status: ExamStatus.PUBLISHED });

        const created = await attemptRepository.create(user.id, exam.id);

        // Retrieve by ID
        const retrievedById = await attemptRepository.findById(created.id);

        // Retrieve by user ID
        const retrievedByUserId = await attemptRepository.findByUserId(user.id);

        // Retrieve by exam ID
        const retrievedByExamId = await attemptRepository.findByExamId(exam.id);

        // All methods should return the same attempt data
        expect(retrievedById).toBeDefined();
        expect(retrievedByUserId).toHaveLength(1);
        expect(retrievedByExamId).toHaveLength(1);

        expect(retrievedById!.id).toBe(created.id);
        expect(retrievedByUserId[0].id).toBe(created.id);
        expect(retrievedByExamId[0].id).toBe(created.id);

        expect(retrievedById!.userId).toBe(user.id);
        expect(retrievedByUserId[0].userId).toBe(user.id);
        expect(retrievedByExamId[0].userId).toBe(user.id);
      }),
      { numRuns: 100 }
    );
  });
});
