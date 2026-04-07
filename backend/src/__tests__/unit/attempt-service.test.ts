import { attemptService } from '../../services/AttemptService';
import { examService } from '../../services/ExamService';
import { userService } from '../../services/UserService';
import { UserRole, AttemptStatus } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('AttemptService', () => {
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
      maxMarks: 100,
    });
    examId = exam.id;
  });

  describe('startAttempt', () => {
    it('should start attempt successfully', async () => {
      const attempt = await attemptService.startAttempt(userId, examId);

      expect(attempt.id).toBeDefined();
      expect(attempt.userId).toBe(userId);
      expect(attempt.examId).toBe(examId);
      expect(attempt.status).toBe(AttemptStatus.IN_PROGRESS);
      expect(attempt.submittedAt).toBeNull();
    });

    it('should throw error if exam not found', async () => {
      await expect(
        attemptService.startAttempt(userId, 'non-existent')
      ).rejects.toThrow('Exam not found');
    });

    it('should throw error if user already has active attempt', async () => {
      await attemptService.startAttempt(userId, examId);

      await expect(
        attemptService.startAttempt(userId, examId)
      ).rejects.toThrow('User already has an active attempt for this exam');
    });
  });

  describe('getAttemptById', () => {
    it('should get attempt by id', async () => {
      const created = await attemptService.startAttempt(userId, examId);
      const attempt = await attemptService.getAttemptById(created.id);

      expect(attempt.id).toBe(created.id);
      expect(attempt.userId).toBe(userId);
    });

    it('should throw error if attempt not found', async () => {
      await expect(
        attemptService.getAttemptById('non-existent')
      ).rejects.toThrow('Attempt not found');
    });
  });

  describe('getUserAttempts', () => {
    it('should get all attempts for user', async () => {
      await attemptService.startAttempt(userId, examId);

      const exam2 = await examService.createExam({
        title: 'Exam 2',
        description: 'Description 2',
        durationMinutes: 90,
        maxMarks: 150,
      });

      await attemptService.startAttempt(userId, exam2.id);

      const attempts = await attemptService.getUserAttempts(userId);

      expect(attempts.length).toBe(2);
    });

    it('should filter attempts by exam', async () => {
      await attemptService.startAttempt(userId, examId);

      const exam2 = await examService.createExam({
        title: 'Exam 2',
        description: 'Description 2',
        durationMinutes: 90,
        maxMarks: 150,
      });

      await attemptService.startAttempt(userId, exam2.id);

      const attempts = await attemptService.getUserAttempts(userId, examId);

      expect(attempts.length).toBe(1);
      expect(attempts[0].examId).toBe(examId);
    });
  });

  describe('getExamAttempts', () => {
    it('should get all attempts for exam', async () => {
      await attemptService.startAttempt(userId, examId);

      const user2 = await userService.register({
        email: 'user2@example.com',
        password: 'password123',
        role: UserRole.USER,
      });

      await attemptService.startAttempt(user2.user.id, examId);

      const attempts = await attemptService.getExamAttempts(examId);

      expect(attempts.length).toBe(2);
    });
  });

  describe('saveAnswers', () => {
    it('should save answers successfully', async () => {
      const { questionService } = await import('../../services/QuestionService');
      
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const q2 = await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 5,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [
          { questionId: q1.id, selectedAnswerIndex: 0 },
          { questionId: q2.id, selectedAnswerIndex: 1 },
        ],
      });

      const rows = await executeQuery<any[]>(
        'SELECT * FROM attempt_answers WHERE attempt_id = ?',
        [attempt.id]
      );

      expect(rows.length).toBe(2);
    });

    it('should update existing answers', async () => {
      const { questionService } = await import('../../services/QuestionService');
      
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const attempt = await attemptService.startAttempt(userId, examId);

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 0 }],
      });

      await attemptService.saveAnswers(attempt.id, {
        answers: [{ questionId: q1.id, selectedAnswerIndex: 2 }],
      });

      const rows = await executeQuery<any[]>(
        'SELECT * FROM attempt_answers WHERE attempt_id = ? AND question_id = ?',
        [attempt.id, q1.id]
      );

      expect(rows.length).toBe(1);
      expect(rows[0].selected_answer_index).toBe(2);
    });

    it('should throw error if attempt not found', async () => {
      await expect(
        attemptService.saveAnswers('non-existent', {
          answers: [{ questionId: 'q1', selectedAnswerIndex: 0 }],
        })
      ).rejects.toThrow('Attempt not found');
    });

    it('should throw error if attempt is already submitted', async () => {
      const attempt = await attemptService.startAttempt(userId, examId);
      await attemptService.submitAttempt(attempt.id);

      await expect(
        attemptService.saveAnswers(attempt.id, {
          answers: [{ questionId: 'q1', selectedAnswerIndex: 0 }],
        })
      ).rejects.toThrow('Cannot save answers for a completed attempt');
    });
  });

  describe('submitAttempt', () => {
    it('should submit attempt successfully', async () => {
      const attempt = await attemptService.startAttempt(userId, examId);
      const submitted = await attemptService.submitAttempt(attempt.id);

      expect(submitted.status).toBe(AttemptStatus.SUBMITTED);
      expect(submitted.submittedAt).toBeDefined();
    });

    it('should throw error if attempt not found', async () => {
      await expect(
        attemptService.submitAttempt('non-existent')
      ).rejects.toThrow('Attempt not found');
    });

    it('should throw error if attempt already submitted', async () => {
      const attempt = await attemptService.startAttempt(userId, examId);
      await attemptService.submitAttempt(attempt.id);

      await expect(
        attemptService.submitAttempt(attempt.id)
      ).rejects.toThrow('Attempt is already submitted');
    });
  });

  describe('hasActiveAttempt', () => {
    it('should return true if user has active attempt', async () => {
      await attemptService.startAttempt(userId, examId);

      const hasActive = await attemptService.hasActiveAttempt(userId, examId);

      expect(hasActive).toBe(true);
    });

    it('should return false if user has no active attempt', async () => {
      const hasActive = await attemptService.hasActiveAttempt(userId, examId);

      expect(hasActive).toBe(false);
    });

    it('should return false if attempt is submitted', async () => {
      const attempt = await attemptService.startAttempt(userId, examId);
      await attemptService.submitAttempt(attempt.id);

      const hasActive = await attemptService.hasActiveAttempt(userId, examId);

      expect(hasActive).toBe(false);
    });
  });
});
