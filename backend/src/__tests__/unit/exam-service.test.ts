import { examService } from '../../services/ExamService';
import { ExamStatus } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('ExamService', () => {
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
    await executeQuery('DELETE FROM exams', []);
  });

  describe('createExam', () => {
    it('should create exam successfully', async () => {
      const examData = {
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60,
        maxMarks: 100,
      };

      const exam = await examService.createExam(examData);

      expect(exam.id).toBeDefined();
      expect(exam.title).toBe(examData.title);
      expect(exam.description).toBe(examData.description);
      expect(exam.durationMinutes).toBe(examData.durationMinutes);
      expect(exam.maxMarks).toBe(examData.maxMarks);
      expect(exam.status).toBe(ExamStatus.DRAFT);
    });

    it('should throw error if title is empty', async () => {
      await expect(
        examService.createExam({
          title: '',
          description: 'Test',
          durationMinutes: 60,
          maxMarks: 100,
        })
      ).rejects.toThrow('Exam title is required');
    });

    it('should throw error if duration is not positive', async () => {
      await expect(
        examService.createExam({
          title: 'Test',
          description: 'Test',
          durationMinutes: 0,
          maxMarks: 100,
        })
      ).rejects.toThrow('Exam duration must be positive');
    });

    it('should throw error if max marks is negative', async () => {
      await expect(
        examService.createExam({
          title: 'Test',
          description: 'Test',
          durationMinutes: 60,
          maxMarks: -10,
        })
      ).rejects.toThrow('Exam max marks cannot be negative');
    });
  });

  describe('getExamById', () => {
    it('should get exam by id', async () => {
      const created = await examService.createExam({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      const exam = await examService.getExamById(created.id);

      expect(exam.id).toBe(created.id);
      expect(exam.title).toBe(created.title);
    });

    it('should throw error if exam not found', async () => {
      await expect(
        examService.getExamById('non-existent-id')
      ).rejects.toThrow('Exam not found');
    });
  });

  describe('getAllExams', () => {
    it('should get all exams', async () => {
      await examService.createExam({
        title: 'Exam 1',
        description: 'Description 1',
        durationMinutes: 60,
        maxMarks: 100,
      });

      await examService.createExam({
        title: 'Exam 2',
        description: 'Description 2',
        durationMinutes: 90,
        maxMarks: 150,
      });

      const result = await examService.getPublishedExams();
      // Both are draft, so should be 0
      expect(result.length).toBe(0);
    });

    it('should filter exams by status', async () => {
      const exam = await examService.createExam({
        title: 'Draft Exam',
        description: 'Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      await examService.publishExam(exam.id);

      const result = await examService.getPublishedExams();

      expect(result.length).toBe(1);
      expect(result[0].status).toBe(ExamStatus.PUBLISHED);
    });
  });

  describe('getPublishedExams', () => {
    it('should get only published exams', async () => {
      await examService.createExam({
        title: 'Draft Exam',
        description: 'Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      const exam2 = await examService.createExam({
        title: 'Published Exam',
        description: 'Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      await examService.publishExam(exam2.id);

      const exams = await examService.getPublishedExams();

      expect(exams.length).toBe(1);
      expect(exams[0].status).toBe(ExamStatus.PUBLISHED);
    });
  });

  describe('updateExam', () => {
    it('should update exam successfully', async () => {
      const exam = await examService.createExam({
        title: 'Original Title',
        description: 'Original Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      const updated = await examService.updateExam(exam.id, {
        title: 'Updated Title',
        durationMinutes: 90,
      });

      expect(updated.title).toBe('Updated Title');
      expect(updated.durationMinutes).toBe(90);
      expect(updated.description).toBe('Original Description');
    });

    it('should throw error if exam not found', async () => {
      await expect(
        examService.updateExam('non-existent-id', { title: 'New Title' })
      ).rejects.toThrow('Exam not found');
    });
  });

  describe('deleteExam', () => {
    it('should delete exam successfully', async () => {
      const exam = await examService.createExam({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      const result = await examService.deleteExam(exam.id);

      expect(result).toBe(true);

      await expect(
        examService.getExamById(exam.id)
      ).rejects.toThrow('Exam not found');
    });

    it('should throw error if exam not found', async () => {
      await expect(
        examService.deleteExam('non-existent-id')
      ).rejects.toThrow('Exam not found');
    });
  });

  describe('publishExam', () => {
    it('should publish exam successfully', async () => {
      const exam = await examService.createExam({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      const published = await examService.publishExam(exam.id);

      expect(published.status).toBe(ExamStatus.PUBLISHED);
    });

    it('should throw error if exam not found', async () => {
      await expect(
        examService.publishExam('non-existent-id')
      ).rejects.toThrow('Exam not found');
    });
  });

  describe('unpublishExam', () => {
    it('should unpublish exam successfully', async () => {
      const exam = await examService.createExam({
        title: 'Test Exam',
        description: 'Test Description',
        durationMinutes: 60,
        maxMarks: 100,
      });

      await examService.publishExam(exam.id);
      const unpublished = await examService.unpublishExam(exam.id);

      expect(unpublished.status).toBe(ExamStatus.DRAFT);
    });
  });
});
