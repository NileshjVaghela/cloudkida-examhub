import { questionService } from '../../services/QuestionService';
import { examService } from '../../services/ExamService';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('QuestionService', () => {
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
    await executeQuery('DELETE FROM questions', []);
    await executeQuery('DELETE FROM exams', []);

    const exam = await examService.createExam({
      title: 'Test Exam',
      description: 'Test Description',
      durationMinutes: 60,
      maxMarks: 0,
    });
    examId = exam.id;
  });

  describe('createQuestion', () => {
    it('should create question successfully', async () => {
      const questionData = {
        examId,
        questionText: 'What is 2+2?',
        options: ['3', '4', '5', '6'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 5,
      };

      const question = await questionService.createQuestion(questionData);

      expect(question.id).toBeDefined();
      expect(question.questionText).toBe(questionData.questionText);
      expect(question.options).toEqual(questionData.options);
      expect(question.correctAnswerIndex).toBe(questionData.correctAnswerIndex);
      expect(question.marks).toBe(questionData.marks);
    });

    it('should update exam max marks when question is created', async () => {
      await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      const exam = await examService.getExamById(examId);
      expect(exam.maxMarks).toBe(10);
    });

    it('should throw error if exam not found', async () => {
      await expect(
        questionService.createQuestion({
          examId: 'non-existent',
          questionText: 'Test',
          options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
          correctAnswerIndex: 0,
          marks: 5,
        })
      ).rejects.toThrow('Exam not found');
    });

    it('should throw error if question text is empty', async () => {
      await expect(
        questionService.createQuestion({
          examId,
          questionText: '',
          options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
          correctAnswerIndex: 0,
          marks: 5,
        })
      ).rejects.toThrow('Question text is required');
    });

    it('should throw error if options count is not 4', async () => {
      await expect(
        questionService.createQuestion({
          examId,
          questionText: 'Test',
          options: ['A', 'B', 'C'] as any,
          correctAnswerIndex: 0,
          marks: 5,
        })
      ).rejects.toThrow('Question must have exactly 4 options');
    });

    it('should throw error if correct answer index is invalid', async () => {
      await expect(
        questionService.createQuestion({
          examId,
          questionText: 'Test',
          options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
          correctAnswerIndex: 4,
          marks: 5,
        })
      ).rejects.toThrow('Correct answer index must be between 0 and 3');
    });

    it('should throw error if marks is not positive', async () => {
      await expect(
        questionService.createQuestion({
          examId,
          questionText: 'Test',
          options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
          correctAnswerIndex: 0,
          marks: 0,
        })
      ).rejects.toThrow('Question marks must be positive');
    });
  });

  describe('getQuestionById', () => {
    it('should get question by id', async () => {
      const created = await questionService.createQuestion({
        examId,
        questionText: 'Test Question',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const question = await questionService.getQuestionById(created.id);

      expect(question.id).toBe(created.id);
      expect(question.questionText).toBe(created.questionText);
    });

    it('should throw error if question not found', async () => {
      await expect(
        questionService.getQuestionById('non-existent')
      ).rejects.toThrow('Question not found');
    });
  });

  describe('getQuestionsByExamId', () => {
    it('should get all questions for an exam', async () => {
      await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 1,
        marks: 10,
      });

      const questions = await questionService.getQuestionsByExamId(examId);

      expect(questions.length).toBe(2);
      const questionTexts = questions.map(q => q.questionText);
      expect(questionTexts).toContain('Question 1');
      expect(questionTexts).toContain('Question 2');
    });

    it('should throw error if exam not found', async () => {
      await expect(
        questionService.getQuestionsByExamId('non-existent')
      ).rejects.toThrow('Exam not found');
    });
  });

  describe('updateQuestion', () => {
    it('should update question successfully', async () => {
      const question = await questionService.createQuestion({
        examId,
        questionText: 'Original Question',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const updated = await questionService.updateQuestion(question.id, {
        questionText: 'Updated Question',
        marks: 10,
      });

      expect(updated.questionText).toBe('Updated Question');
      expect(updated.marks).toBe(10);
    });

    it('should update exam max marks when question marks change', async () => {
      const question = await questionService.createQuestion({
        examId,
        questionText: 'Question',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      await questionService.updateQuestion(question.id, { marks: 15 });

      const exam = await examService.getExamById(examId);
      expect(exam.maxMarks).toBe(15);
    });

    it('should throw error if question not found', async () => {
      await expect(
        questionService.updateQuestion('non-existent', { marks: 10 })
      ).rejects.toThrow('Question not found');
    });
  });

  describe('deleteQuestion', () => {
    it('should delete question successfully', async () => {
      const question = await questionService.createQuestion({
        examId,
        questionText: 'Test Question',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 5,
      });

      const result = await questionService.deleteQuestion(question.id);

      expect(result).toBe(true);

      await expect(
        questionService.getQuestionById(question.id)
      ).rejects.toThrow('Question not found');
    });

    it('should update exam max marks when question is deleted', async () => {
      const q1 = await questionService.createQuestion({
        examId,
        questionText: 'Question 1',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 10,
      });

      await questionService.createQuestion({
        examId,
        questionText: 'Question 2',
        options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
        correctAnswerIndex: 0,
        marks: 15,
      });

      await questionService.deleteQuestion(q1.id);

      const exam = await examService.getExamById(examId);
      expect(exam.maxMarks).toBe(15);
    });

    it('should throw error if question not found', async () => {
      await expect(
        questionService.deleteQuestion('non-existent')
      ).rejects.toThrow('Question not found');
    });
  });
});
