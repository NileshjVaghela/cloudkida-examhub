/**
 * Property-based tests for database constraints
 * Feature: mcq-exam-app
 * Tests Properties 39, 40, 41
 */

import * as fc from 'fast-check';
import {
  setupTestDatabase,
  teardownTestDatabase,
  clearAllTables,
  createTestUser,
  createTestExam,
  createTestQuestion,
  createTestAttempt,
  generateUUID,
  generateNonExistentUUID,
} from '../helpers/database.helper';
import { executeQuery } from '../../database/connection';
import { UserRole, AttemptStatus } from '../../models';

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

describe('Property 39: Foreign key constraint enforcement', () => {
  // Feature: mcq-exam-app, Property 39: Foreign key constraint enforcement
  it('should reject questions with non-existent exam_id', async () => {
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
          const nonExistentExamId = generateNonExistentUUID();
          const questionId = generateUUID();

          // Attempt to insert question with non-existent exam_id
          await expect(
            executeQuery(
              'INSERT INTO questions (id, exam_id, question_text, options, correct_answer_index, marks) VALUES (?, ?, ?, ?, ?, ?)',
              [
                questionId,
                nonExistentExamId,
                questionText,
                JSON.stringify(options),
                correctAnswerIndex,
                marks,
              ]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject exam_attempts with non-existent user_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        // Create a valid exam
        const exam = await createTestExam();

        const nonExistentUserId = generateNonExistentUUID();
        const attemptId = generateUUID();

        // Attempt to insert exam_attempt with non-existent user_id
        await expect(
          executeQuery(
            'INSERT INTO exam_attempts (id, user_id, exam_id, status) VALUES (?, ?, ?, ?)',
            [attemptId, nonExistentUserId, exam.id, AttemptStatus.IN_PROGRESS]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject exam_attempts with non-existent exam_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        // Create a valid user
        const user = await createTestUser();

        const nonExistentExamId = generateNonExistentUUID();
        const attemptId = generateUUID();

        // Attempt to insert exam_attempt with non-existent exam_id
        await expect(
          executeQuery(
            'INSERT INTO exam_attempts (id, user_id, exam_id, status) VALUES (?, ?, ?, ?)',
            [attemptId, user.id, nonExistentExamId, AttemptStatus.IN_PROGRESS]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject attempt_answers with non-existent attempt_id', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 3 }),
        async (selectedAnswerIndex) => {
          // Create valid exam and question
          const exam = await createTestExam();
          const question = await createTestQuestion(exam.id);

          const nonExistentAttemptId = generateNonExistentUUID();
          const answerId = generateUUID();

          // Attempt to insert attempt_answer with non-existent attempt_id
          await expect(
            executeQuery(
              'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
              [answerId, nonExistentAttemptId, question.id, selectedAnswerIndex]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject attempt_answers with non-existent question_id', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 3 }),
        async (selectedAnswerIndex) => {
          // Create valid user, exam, and attempt
          const user = await createTestUser();
          const exam = await createTestExam();
          const attempt = await createTestAttempt(user.id, exam.id);

          const nonExistentQuestionId = generateNonExistentUUID();
          const answerId = generateUUID();

          // Attempt to insert attempt_answer with non-existent question_id
          await expect(
            executeQuery(
              'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
              [answerId, attempt.id, nonExistentQuestionId, selectedAnswerIndex]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should cascade delete questions when exam is deleted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 5 }),
        async (questionCount) => {
          // Create exam with questions
          const exam = await createTestExam();
          const questionIds: string[] = [];

          for (let i = 0; i < questionCount; i++) {
            const question = await createTestQuestion(exam.id);
            questionIds.push(question.id);
          }

          // Delete the exam
          await executeQuery('DELETE FROM exams WHERE id = ?', [exam.id]);

          // Verify all questions are deleted
          for (const questionId of questionIds) {
            const rows = await executeQuery<any[]>(
              'SELECT * FROM questions WHERE id = ?',
              [questionId]
            );
            expect(rows).toHaveLength(0);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 40: Unique constraint enforcement', () => {
  // Feature: mcq-exam-app, Property 40: Unique constraint enforcement
  it('should reject duplicate email addresses', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.constantFrom(UserRole.ADMIN, UserRole.USER),
        async (email, role) => {
          // Create first user with email
          await createTestUser({ email, role });

          // Attempt to create second user with same email
          const secondUserId = generateUUID();
          await expect(
            executeQuery(
              'INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)',
              [secondUserId, email, 'hashed_password', role]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject duplicate attempt_id and question_id combination in attempt_answers', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 0, max: 3 }),
        async (firstAnswer, secondAnswer) => {
          // Create user, exam, question, and attempt
          const user = await createTestUser();
          const exam = await createTestExam();
          const question = await createTestQuestion(exam.id);
          const attempt = await createTestAttempt(user.id, exam.id);

          // Insert first answer
          const firstAnswerId = generateUUID();
          await executeQuery(
            'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
            [firstAnswerId, attempt.id, question.id, firstAnswer]
          );

          // Attempt to insert second answer for same attempt and question
          const secondAnswerId = generateUUID();
          await expect(
            executeQuery(
              'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
              [secondAnswerId, attempt.id, question.id, secondAnswer]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Property 41: NOT NULL constraint enforcement', () => {
  // Feature: mcq-exam-app, Property 41: NOT NULL constraint enforcement
  it('should reject users without email', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(UserRole.ADMIN, UserRole.USER),
        async (role) => {
          const userId = generateUUID();

          await expect(
            executeQuery(
              'INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)',
              [userId, null, 'hashed_password', role]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject users without password_hash', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.constantFrom(UserRole.ADMIN, UserRole.USER),
        async (email, role) => {
          const userId = generateUUID();

          await expect(
            executeQuery(
              'INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)',
              [userId, email, null, role]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject exams without title', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 2000 }),
        fc.integer({ min: 1, max: 300 }),
        async (description, durationMinutes) => {
          const examId = generateUUID();

          await expect(
            executeQuery(
              'INSERT INTO exams (id, title, description, duration_minutes, max_marks) VALUES (?, ?, ?, ?, ?)',
              [examId, null, description, durationMinutes, 0]
            )
          ).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject questions without question_text', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const exam = await createTestExam();
        const questionId = generateUUID();
        const options = ['A', 'B', 'C', 'D'];

        await expect(
          executeQuery(
            'INSERT INTO questions (id, exam_id, question_text, options, correct_answer_index, marks) VALUES (?, ?, ?, ?, ?, ?)',
            [questionId, exam.id, null, JSON.stringify(options), 0, 10]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject exam_attempts without user_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const exam = await createTestExam();
        const attemptId = generateUUID();

        await expect(
          executeQuery(
            'INSERT INTO exam_attempts (id, user_id, exam_id, status) VALUES (?, ?, ?, ?)',
            [attemptId, null, exam.id, AttemptStatus.IN_PROGRESS]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject exam_attempts without exam_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const user = await createTestUser();
        const attemptId = generateUUID();

        await expect(
          executeQuery(
            'INSERT INTO exam_attempts (id, user_id, exam_id, status) VALUES (?, ?, ?, ?)',
            [attemptId, user.id, null, AttemptStatus.IN_PROGRESS]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject attempt_answers without attempt_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const exam = await createTestExam();
        const question = await createTestQuestion(exam.id);
        const answerId = generateUUID();

        await expect(
          executeQuery(
            'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
            [answerId, null, question.id, 0]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });

  it('should reject attempt_answers without question_id', async () => {
    await fc.assert(
      fc.asyncProperty(fc.record({}), async () => {
        const user = await createTestUser();
        const exam = await createTestExam();
        const attempt = await createTestAttempt(user.id, exam.id);
        const answerId = generateUUID();

        await expect(
          executeQuery(
            'INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_index) VALUES (?, ?, ?, ?)',
            [answerId, attempt.id, null, 0]
          )
        ).rejects.toThrow();
      }),
      { numRuns: 100 }
    );
  });
});
