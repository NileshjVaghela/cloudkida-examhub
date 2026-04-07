/**
 * Property-based tests for attempt API
 * Feature: mcq-exam-app
 * Tests Properties 23, 24, 26, 30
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
import { attemptService } from '../../services/AttemptService';
import { evaluationService } from '../../services/EvaluationService';
import { questionService } from '../../services/QuestionService';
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

// Custom arbitraries for generating valid test data
// (Currently unused but available for future extensions)

describe('Attempt API Property Tests', () => {
  // Feature: mcq-exam-app, Property 23: Manual submission records completion
  test('Property 23: Manual submission records completion', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // number of attempts to test
        async (numAttempts) => {
          const testId = randomUUID();
          
          for (let i = 0; i < numAttempts; i++) {
            // Create user and exam for each iteration
            const user = await createTestUser({
              email: `user-${testId}-${i}@test.com`,
              passwordHash: 'hashed_password',
              role: UserRole.USER,
            });
            
            const exam = await createTestExam({
              title: `Test Exam ${testId.substring(0, 8)}-${i}`,
              description: 'Test exam description',
              durationMinutes: 60,
              maxMarks: 100,
            });

            // Create question for the exam
            const question = await questionService.createQuestion({
              examId: exam.id,
              questionText: 'What is 2 + 2?',
              options: ['3', '4', '5', '6'],
              correctAnswerIndex: 1,
              marks: 10,
            });

            // Start attempt
            const attempt = await attemptService.startAttempt(user.id, exam.id);
            
            // Property: New attempt should be in progress
            expect(attempt.status).toBe(AttemptStatus.IN_PROGRESS);
            expect(attempt.startedAt).toBeDefined();
            expect(attempt.submittedAt).toBeNull();

            // Save some answers
            await attemptService.saveAnswers(attempt.id, {
              answers: [{
                questionId: question.id,
                selectedAnswerIndex: 1
              }]
            });

            // Submit attempt manually
            const submittedAttempt = await attemptService.submitAttempt(attempt.id);

            // Property: Manual submission should record completion
            expect(submittedAttempt.status).toBe(AttemptStatus.SUBMITTED);
            expect(submittedAttempt.submittedAt).toBeDefined();
            expect(submittedAttempt.submittedAt).toBeInstanceOf(Date);
            
            // Property: Submission time should be after or equal to start time
            expect(submittedAttempt.submittedAt!.getTime()).toBeGreaterThanOrEqual(
              submittedAttempt.startedAt.getTime()
            );
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  // Feature: mcq-exam-app, Property 24: No duplicate active attempts
  test('Property 24: No duplicate active attempts', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }), // number of attempt tries
        async (numTries) => {
          const testId = randomUUID();
          
          // Create user and exam
          const user = await createTestUser({
            email: `user-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.USER,
          });
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          // Start first attempt
          const firstAttempt = await attemptService.startAttempt(user.id, exam.id);
          expect(firstAttempt.status).toBe(AttemptStatus.IN_PROGRESS);

          // Property: Subsequent attempts should be rejected while one is active
          for (let i = 1; i < numTries; i++) {
            try {
              await attemptService.startAttempt(user.id, exam.id);
              
              // If we reach here, the property failed
              expect(true).toBe(false); // Force failure
            } catch (error) {
              // Property: Should throw error about active attempt
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message).toContain('already has an active attempt');
              }
            }
          }

          // Property: After submitting, new attempt should be allowed
          await attemptService.submitAttempt(firstAttempt.id);
          
          const secondAttempt = await attemptService.startAttempt(user.id, exam.id);
          expect(secondAttempt.status).toBe(AttemptStatus.IN_PROGRESS);
          expect(secondAttempt.id).not.toBe(firstAttempt.id);
        }
      ),
      { numRuns: 30 }
    );
  });

  // Feature: mcq-exam-app, Property 26: Answer modification before submission
  test('Property 26: Answer modification before submission', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 2, maxLength: 5 }), // different answer choices
        async (answerSequence) => {
          const testId = randomUUID();
          
          // Create user and exam
          const user = await createTestUser({
            email: `user-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.USER,
          });
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: 100,
          });

          const question = await questionService.createQuestion({
            examId: exam.id,
            questionText: 'What is 2 + 2?',
            options: ['3', '4', '5', '6'],
            correctAnswerIndex: 1,
            marks: 10,
          });

          // Start attempt
          const attempt = await attemptService.startAttempt(user.id, exam.id);

          // Property: Should be able to modify answers multiple times before submission
          for (const answerIndex of answerSequence) {
            await attemptService.saveAnswers(attempt.id, {
              answers: [{
                questionId: question.id,
                selectedAnswerIndex: answerIndex
              }]
            });
            
            // Verify attempt is still in progress
            const currentAttempt = await attemptService.getAttemptById(attempt.id);
            expect(currentAttempt.status).toBe(AttemptStatus.IN_PROGRESS);
          }

          // Submit attempt
          const submittedAttempt = await attemptService.submitAttempt(attempt.id);
          expect(submittedAttempt.status).toBe(AttemptStatus.SUBMITTED);

          // Property: Should not be able to modify answers after submission
          try {
            await attemptService.saveAnswers(attempt.id, {
              answers: [{
                questionId: question.id,
                selectedAnswerIndex: 0
              }]
            });
            
            // If we reach here, the property failed
            expect(true).toBe(false); // Force failure
          } catch (error) {
            // Property: Should throw error about completed attempt
            expect(error instanceof Error).toBe(true);
            if (error instanceof Error) {
              expect(error.message).toContain('Cannot save answers for a completed attempt');
            }
          }
        }
      ),
      { numRuns: 30 }
    );
  });

  // Feature: mcq-exam-app, Property 30: Evaluation results are persisted
  test('Property 30: Evaluation results are persisted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 3 }), // answer choices
        async (answerChoices) => {
          const testId = randomUUID();
          
          // Create user and exam
          const user = await createTestUser({
            email: `user-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.USER,
          });
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: answerChoices.length * 10, // 10 marks per question
          });

          // Create questions
          const questions: any[] = [];
          for (let i = 0; i < answerChoices.length; i++) {
            const question = await questionService.createQuestion({
              examId: exam.id,
              questionText: `Question ${i + 1}: What is ${i + 2} + ${i + 2}?`,
              options: [`${i + 3}`, `${(i + 2) * 2}`, `${i + 5}`, `${i + 6}`],
              correctAnswerIndex: 1, // Always second option is correct
              marks: 10,
            });
            questions.push(question);
          }

          // Start attempt
          const attempt = await attemptService.startAttempt(user.id, exam.id);

          // Save answers
          const answers = answerChoices.map((choice, index) => ({
            questionId: questions[index].id,
            selectedAnswerIndex: choice
          }));

          await attemptService.saveAnswers(attempt.id, { answers });

          // Submit attempt
          await attemptService.submitAttempt(attempt.id);

          // Evaluate attempt
          const results = await evaluationService.evaluateAttempt(attempt.id);

          // Property: Evaluation results should be persisted
          expect(results.attemptId).toBe(attempt.id);
          expect(results.questionResults).toHaveLength(answerChoices.length);
          expect(results.maxScore).toBe(answerChoices.length * 10);
          
          // Calculate expected score
          const expectedScore = answerChoices.reduce((score, choice) => {
            return score + (choice === 1 ? 10 : 0); // Correct answer is index 1
          }, 0);
          
          expect(results.totalScore).toBe(expectedScore);
          expect(results.percentage).toBe(expectedScore / results.maxScore * 100);

          // Property: Results should be retrievable multiple times with same values
          const secondResults = await evaluationService.evaluateAttempt(attempt.id);
          expect(secondResults.totalScore).toBe(results.totalScore);
          expect(secondResults.percentage).toBe(results.percentage);
          expect(secondResults.questionResults).toHaveLength(results.questionResults.length);

          // Property: Attempt should have updated scores
          const updatedAttempt = await attemptService.getAttemptById(attempt.id);
          expect(updatedAttempt.totalScore).toBe(expectedScore);
          
          // Check percentage with tolerance for floating point precision
          const expectedPercentage = expectedScore / results.maxScore * 100;
          const actualPercentage = Number(updatedAttempt.percentage);
          expect(Math.abs(actualPercentage - expectedPercentage)).toBeLessThan(0.01);
        }
      ),
      { numRuns: 25 }
    );
  });

  // Additional property: Attempt lifecycle consistency
  test('Property: Attempt lifecycle maintains consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // number of questions
        async (numQuestions) => {
          const testId = randomUUID();
          
          // Create user and exam
          const user = await createTestUser({
            email: `user-${testId}@test.com`,
            passwordHash: 'hashed_password',
            role: UserRole.USER,
          });
          
          const exam = await createTestExam({
            title: `Test Exam ${testId.substring(0, 8)}`,
            description: 'Test exam description',
            durationMinutes: 60,
            maxMarks: numQuestions * 10,
          });

          // Create questions
          const questions = [];
          for (let i = 0; i < numQuestions; i++) {
            const question = await questionService.createQuestion({
              examId: exam.id,
              questionText: `Question ${i + 1}`,
              options: ['A', 'B', 'C', 'D'],
              correctAnswerIndex: 0,
              marks: 10,
            });
            questions.push(question);
          }

          // Property: Attempt lifecycle should be consistent
          const attempt = await attemptService.startAttempt(user.id, exam.id);
          
          // Initial state
          expect(attempt.status).toBe(AttemptStatus.IN_PROGRESS);
          expect(attempt.totalScore).toBeNull();
          expect(attempt.percentage).toBeNull();
          expect(attempt.submittedAt).toBeNull();

          // After submission
          const submittedAttempt = await attemptService.submitAttempt(attempt.id);
          expect(submittedAttempt.status).toBe(AttemptStatus.SUBMITTED);
          expect(submittedAttempt.submittedAt).toBeDefined();

          // After evaluation
          await evaluationService.evaluateAttempt(attempt.id);
          const evaluatedAttempt = await attemptService.getAttemptById(attempt.id);
          expect(evaluatedAttempt.totalScore).toBeDefined();
          expect(evaluatedAttempt.percentage).toBeDefined();
        }
      ),
      { numRuns: 20 }
    );
  });
});
