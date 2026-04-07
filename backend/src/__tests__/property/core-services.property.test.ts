import * as fc from 'fast-check';
import { examService } from '../../services/ExamService';
import { questionService } from '../../services/QuestionService';
import { attemptService } from '../../services/AttemptService';
import { userService } from '../../services/UserService';
import { UserRole } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

// Feature: mcq-exam-app, Property 7: Exam updates are persisted
// Feature: mcq-exam-app, Property 14: Question updates are persisted
// Feature: mcq-exam-app, Property 15: Question deletion updates exam marks
// Feature: mcq-exam-app, Property 19: Adding questions updates exam total marks
// Feature: mcq-exam-app, Property 25: Answer persistence during attempt

describe('Core Services Property Tests', () => {
  beforeAll(async () => {
    await initializeDatabase({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER || 'mcq_user',
      password: process.env.DB_PASSWORD || 'mcq_password',
      database: process.env.DB_NAME || 'mcq_exam_db',
    });
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await executeQuery('DELETE FROM attempt_answers', []);
    await executeQuery('DELETE FROM exam_attempts', []);
    await executeQuery('DELETE FROM questions', []);
    await executeQuery('DELETE FROM exams', []);
    await executeQuery('DELETE FROM users', []);
  });

  describe('Property 7: Exam updates are persisted', () => {
    it('should persist any valid exam updates', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 200 }),
          fc.integer({ min: 1, max: 300 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.integer({ min: 1, max: 300 }),
          async (title1, desc1, duration1, title2, duration2) => {
            const exam = await examService.createExam({
              title: title1,
              description: desc1,
              durationMinutes: duration1,
              maxMarks: 0,
            });

            await examService.updateExam(exam.id, {
              title: title2,
              durationMinutes: duration2,
            });

            const retrieved = await examService.getExamById(exam.id);

            expect(retrieved.title).toBe(title2);
            expect(retrieved.durationMinutes).toBe(duration2);
            expect(retrieved.description).toBe(desc1);

            await examService.deleteExam(exam.id);
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  describe('Property 14: Question updates are persisted', () => {
    it('should persist any valid question updates', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.integer({ min: 1, max: 20 }),
          fc.integer({ min: 1, max: 20 }),
          async (text1, text2, marks1, marks2) => {
            const exam = await examService.createExam({
              title: 'Test Exam',
              description: 'Test',
              durationMinutes: 60,
              maxMarks: 0,
            });

            const question = await questionService.createQuestion({
              examId: exam.id,
              questionText: text1,
              options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
              correctAnswerIndex: 0,
              marks: marks1,
            });

            await questionService.updateQuestion(question.id, {
              questionText: text2,
              marks: marks2,
            });

            const retrieved = await questionService.getQuestionById(question.id);

            expect(retrieved.questionText).toBe(text2);
            expect(retrieved.marks).toBe(marks2);

            await examService.deleteExam(exam.id);
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  describe('Property 15: Question deletion updates exam marks', () => {
    it('should update exam marks when any question is deleted', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 20 }),
          fc.integer({ min: 1, max: 20 }),
          fc.integer({ min: 1, max: 20 }),
          async (marks1, marks2, marks3) => {
            const exam = await examService.createExam({
              title: 'Test Exam',
              description: 'Test',
              durationMinutes: 60,
              maxMarks: 0,
            });

            const q1 = await questionService.createQuestion({
              examId: exam.id,
              questionText: 'Q1',
              options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
              correctAnswerIndex: 0,
              marks: marks1,
            });

            const q2 = await questionService.createQuestion({
              examId: exam.id,
              questionText: 'Q2',
              options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
              correctAnswerIndex: 0,
              marks: marks2,
            });

            await questionService.createQuestion({
              examId: exam.id,
              questionText: 'Q3',
              options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
              correctAnswerIndex: 0,
              marks: marks3,
            });

            const beforeDelete = await examService.getExamById(exam.id);
            expect(beforeDelete.maxMarks).toBe(marks1 + marks2 + marks3);

            await questionService.deleteQuestion(q1.id);

            const afterDelete = await examService.getExamById(exam.id);
            expect(afterDelete.maxMarks).toBe(marks2 + marks3);

            await questionService.deleteQuestion(q2.id);

            const afterSecondDelete = await examService.getExamById(exam.id);
            expect(afterSecondDelete.maxMarks).toBe(marks3);

            await examService.deleteExam(exam.id);
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  describe('Property 19: Adding questions updates exam total marks', () => {
    it('should update exam marks when any question is added', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.integer({ min: 1, max: 20 }), { minLength: 1, maxLength: 5 }),
          async (marksArray) => {
            const exam = await examService.createExam({
              title: 'Test Exam',
              description: 'Test',
              durationMinutes: 60,
              maxMarks: 0,
            });

            let expectedTotal = 0;

            for (const marks of marksArray) {
              await questionService.createQuestion({
                examId: exam.id,
                questionText: `Question ${marks}`,
                options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
                correctAnswerIndex: 0,
                marks,
              });

              expectedTotal += marks;

              const currentExam = await examService.getExamById(exam.id);
              expect(currentExam.maxMarks).toBe(expectedTotal);
            }

            await examService.deleteExam(exam.id);
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  describe('Property 25: Answer persistence during attempt', () => {
    it('should persist any answer updates during attempt', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 5 }),
          async (answerIndices) => {
            const user = await userService.register({
              email: `test${Date.now()}@example.com`,
              password: 'password123',
              role: UserRole.USER,
            });

            const exam = await examService.createExam({
              title: 'Test Exam',
              description: 'Test',
              durationMinutes: 60,
              maxMarks: 0,
            });

            const questions: any[] = [];
            for (let i = 0; i < answerIndices.length; i++) {
              const q = await questionService.createQuestion({
                examId: exam.id,
                questionText: `Question ${i}`,
                options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
                correctAnswerIndex: 0,
                marks: 5,
              });
              questions.push(q);
            }

            const attempt = await attemptService.startAttempt(user.user.id, exam.id);

            const answers = questions.map((q, i) => ({
              questionId: q.id,
              selectedAnswerIndex: answerIndices[i],
            }));

            await attemptService.saveAnswers(attempt.id, { answers });

            const savedAnswers = await executeQuery<any[]>(
              'SELECT question_id, selected_answer_index FROM attempt_answers WHERE attempt_id = ?',
              [attempt.id]
            );

            expect(savedAnswers.length).toBe(answerIndices.length);

            for (let i = 0; i < questions.length; i++) {
              const saved = savedAnswers.find(a => a.question_id === questions[i].id);
              expect(saved?.selected_answer_index).toBe(answerIndices[i]);
            }

            await examService.deleteExam(exam.id);
            await executeQuery('DELETE FROM users WHERE id = ?', [user.user.id]);
          }
        ),
        { numRuns: 10 }
      );
    });
  });
});
