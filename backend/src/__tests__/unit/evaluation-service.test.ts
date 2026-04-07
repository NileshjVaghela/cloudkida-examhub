import { evaluationService } from '../../services/EvaluationService';
import { attemptService } from '../../services/AttemptService';
import { examService } from '../../services/ExamService';
import { questionService } from '../../services/QuestionService';
import { userService } from '../../services/UserService';
import { UserRole } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('EvaluationService', () => {
  let userId: string;
  let examId: string;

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

    const user = await userService.register({
      email: 'test@example.com',
      password: 'password123',
      role: UserRole.USER,
    });
    userId = user.user.id;

    const exam = await examService.createExam({
      title: 'Test Exam',
      description: 'Test Description',
      durationMinutes: 60,
      maxMarks: 0,
    });
    examId = exam.id;
  });

  describe('evaluateAttempt', () => {
    it('should evaluate attempt with all correct answers', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 15,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 1 },
          { questionId: q2.id, selectedAnswerIndex: 2 },
        ],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(25);
      expect(result.maxScore).toBe(25);
      expect(result.percentage).toBe(100);
      expect(result.passStatus).toBe('pass');
      expect(result.questionResults.length).toBe(2);
      expect(result.questionResults[0].isCorrect).toBe(true);
      expect(result.questionResults[1].isCorrect).toBe(true);
    });

    it('should evaluate attempt with all incorrect answers', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 15,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 0 },
          { questionId: q2.id, selectedAnswerIndex: 0 },
        ],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(0);
      expect(result.maxScore).toBe(25);
      expect(result.percentage).toBe(0);
      expect(result.passStatus).toBe('fail');
      expect(result.questionResults[0].isCorrect).toBe(false);
      expect(result.questionResults[1].isCorrect).toBe(false);
    });

    it('should evaluate attempt with partial correct answers', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 1 },
          { questionId: q2.id, selectedAnswerIndex: 0 },
        ],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(10);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(50);
      expect(result.passStatus).toBe('pass');
      
      const q1Result = result.questionResults.find(r => r.questionId === q1.id);
      const q2Result = result.questionResults.find(r => r.questionId === q2.id);
      
      expect(q1Result?.isCorrect).toBe(true);
      expect(q2Result?.isCorrect).toBe(false);
    });

    it('should handle unanswered questions', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 1 }],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(10);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(50);
      
      const q1Result = result.questionResults.find(r => r.questionId === q1.id);
      const unansweredResult = result.questionResults.find(r => r.questionId !== q1.id);
      
      expect(q1Result?.isCorrect).toBe(true);
      expect(unansweredResult?.isCorrect).toBe(false);
      expect(unansweredResult?.selectedAnswer).toBeNull();
    });

    it('should update attempt with evaluation results', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 1 }],
      });

      await attemptService.submitAttempt(attempt.id);
      await evaluationService.evaluateAttempt(attempt.id);

      const updatedAttempt = await attemptService.getAttemptById(attempt.id);

      expect(updatedAttempt.totalScore).toBe(10);
      expect(Number(updatedAttempt.percentage)).toBe(100);
    });

    it('should throw error if attempt not found', async () => {
      await expect(
        evaluationService.evaluateAttempt('non-existent')
      ).rejects.toThrow('Attempt not found');
    });

    it('should calculate percentage correctly', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 7,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 13,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 0 },
        ],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(7);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(35);
      expect(result.passStatus).toBe('fail');
    });
  });
});
