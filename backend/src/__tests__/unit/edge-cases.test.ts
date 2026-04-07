import { examService } from '../../services/ExamService';
import { questionService } from '../../services/QuestionService';
import { attemptService } from '../../services/AttemptService';
import { evaluationService } from '../../services/EvaluationService';
import { userService } from '../../services/UserService';
import { UserRole } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('Core Services Edge Cases', () => {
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

  describe('Exam deletion with existing attempts', () => {
    it('should delete exam and cascade delete attempts', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 0 }],
      });

      await examService.deleteExam(examId);

      const attempts = await executeQuery<any[]>(
        'SELECT * FROM exam_attempts WHERE exam_id = ?',
        [examId]
      );

      expect(attempts.length).toBe(0);
    });

    it('should delete exam with multiple attempts from different users', async () => {
      const user2 = await userService.register({
        email: 'user2@example.com',
        password: 'password123',
        role: UserRole.USER,
      });

      await attemptService.startAttempt(userId, examId);
      await attemptService.startAttempt(user2.user.id, examId);

      await examService.deleteExam(examId);

      const attempts = await executeQuery<any[]>(
        'SELECT * FROM exam_attempts WHERE exam_id = ?',
        [examId]
      );

      expect(attempts.length).toBe(0);
    });
  });

  describe('Question deletion and marks recalculation', () => {
    it('should recalculate marks when deleting first question', async () => {
      await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 15,
      });

      const q3 = await questionService.createQuestion({
        examId,
        questionText: 'Q3',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 20,
      });

      await questionService.deleteQuestion(q2.id);

      const exam = await examService.getExamById(examId);
      expect(exam.maxMarks).toBe(30);

      await questionService.deleteQuestion(q3.id);

      const exam2 = await examService.getExamById(examId);
      expect(exam2.maxMarks).toBe(10);
    });

    it('should handle deleting all questions', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 15,
      });

      await questionService.deleteQuestion(q1.id);
      await questionService.deleteQuestion(q2.id);

      const exam = await examService.getExamById(examId);
      expect(exam.maxMarks).toBe(0);
    });

    it('should recalculate marks with varying question marks', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 7,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 13,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Q3',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const beforeDelete = await examService.getExamById(examId);
      expect(beforeDelete.maxMarks).toBe(25);

      await questionService.deleteQuestion(q1.id);

      const afterDelete = await examService.getExamById(examId);
      expect(afterDelete.maxMarks).toBe(18);
    });
  });

  describe('Evaluation with all correct answers', () => {
    it('should give 100% for all correct answers', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 0 },
          { questionId: q2.id, selectedAnswerIndex: 2 },
        ],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(20);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(100);
      expect(result.passStatus).toBe('pass');
      expect(result.questionResults.every(q => q.isCorrect)).toBe(true);
    });

    it('should handle single question with all correct', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 3,
        marks: 25,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 3 }],
      });

      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(25);
      expect(result.percentage).toBe(100);
      expect(result.passStatus).toBe('pass');
    });
  });

  describe('Evaluation with all incorrect answers', () => {
    it('should give 0% for all incorrect answers', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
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

      expect(result.totalScore).toBe(0);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(0);
      expect(result.passStatus).toBe('fail');
      expect(result.questionResults.every(q => !q.isCorrect)).toBe(true);
    });

    it('should handle all unanswered questions as incorrect', async () => {
      await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
      });

      const attempt = await attemptService.startAttempt(userId, examId);
      await attemptService.submitAttempt(attempt.id);

      const result = await evaluationService.evaluateAttempt(attempt.id);

      expect(result.totalScore).toBe(0);
      expect(result.percentage).toBe(0);
      expect(result.passStatus).toBe('fail');
    });
  });

  describe('Evaluation with partial correct answers', () => {
    it('should calculate correct percentage for 50% correct', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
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

      expect(result.totalScore).toBe(10);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(50);
      expect(result.passStatus).toBe('pass');
    });

    it('should handle unequal marks distribution', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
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

      expect(result.totalScore).toBe(5);
      expect(result.maxScore).toBe(20);
      expect(result.percentage).toBe(25);
      expect(result.passStatus).toBe('fail');
    });

    it('should handle mix of correct, incorrect, and unanswered', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Q1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Q2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Q3',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 2,
        marks: 10,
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

      expect(result.totalScore).toBe(10);
      expect(result.maxScore).toBe(30);
      expect(result.percentage).toBeCloseTo(33.33, 1);
      expect(result.passStatus).toBe('fail');
    });
  });
});
