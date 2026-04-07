import { examRepository } from '../repositories';
import { Exam, CreateExamDTO, UpdateExamDTO, ExamFilters, PaginatedResult, ExamStatus } from '../models';

export class ExamService {
  async createExam(examData: CreateExamDTO): Promise<Exam> {
    this.validateExamData(examData);
    return examRepository.create(examData);
  }

  async getExamById(id: string): Promise<Exam> {
    const exam = await examRepository.findById(id);
    if (!exam) {
      throw new Error('Exam not found');
    }
    return exam;
  }

  async getAllExams(filters: ExamFilters = {}): Promise<PaginatedResult<Exam>> {
    return examRepository.findAll(filters);
  }

  async getPublishedExams(): Promise<Exam[]> {
    return examRepository.findPublished();
  }

  async updateExam(id: string, updates: UpdateExamDTO): Promise<Exam> {
    const exam = await examRepository.findById(id);
    if (!exam) {
      throw new Error('Exam not found');
    }

    if (updates.title !== undefined || updates.description !== undefined || 
        updates.durationMinutes !== undefined || updates.maxMarks !== undefined) {
      this.validateExamData({
        title: updates.title || exam.title,
        description: updates.description || exam.description,
        durationMinutes: updates.durationMinutes !== undefined ? updates.durationMinutes : exam.durationMinutes,
        maxMarks: updates.maxMarks !== undefined ? updates.maxMarks : exam.maxMarks,
      });
    }

    return examRepository.update(id, updates);
  }

  async deleteExam(id: string): Promise<boolean> {
    const exam = await examRepository.findById(id);
    if (!exam) {
      throw new Error('Exam not found');
    }
    return examRepository.delete(id);
  }

  async publishExam(id: string): Promise<Exam> {
    const exam = await examRepository.findById(id);
    if (!exam) {
      throw new Error('Exam not found');
    }
    return examRepository.updateStatus(id, ExamStatus.PUBLISHED);
  }

  async unpublishExam(id: string): Promise<Exam> {
    const exam = await examRepository.findById(id);
    if (!exam) {
      throw new Error('Exam not found');
    }
    return examRepository.updateStatus(id, ExamStatus.DRAFT);
  }

  private validateExamData(data: CreateExamDTO): void {
    if (!data.title || data.title.trim().length === 0) {
      throw new Error('Exam title is required');
    }

    if (data.title.length > 200) {
      throw new Error('Exam title must not exceed 200 characters');
    }

    if (!data.description || data.description.trim().length === 0) {
      throw new Error('Exam description is required');
    }

    if (data.durationMinutes <= 0) {
      throw new Error('Exam duration must be positive');
    }

    const maxMarks = data.maxMarks || 0;
    if (maxMarks < 0) {
      throw new Error('Exam max marks cannot be negative');
    }

    if (!Number.isInteger(data.durationMinutes)) {
      throw new Error('Exam duration must be an integer');
    }

    if (!Number.isInteger(maxMarks)) {
      throw new Error('Exam max marks must be an integer');
    }
  }
}

export const examService = new ExamService();
