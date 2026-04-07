import { apiClient } from './apiClient';
import { Exam } from '../types/api';

export const examService = {
  async getAllExams(): Promise<Exam[]> {
    const data = await apiClient.get<{ exams: Exam[] }>('/exams?limit=100');
    return data.exams || [];
  },

  async getExamById(id: string): Promise<Exam> {
    const data = await apiClient.get<{ exam: Exam }>(`/exams/${id}`);
    return data.exam;
  },

  async createExam(examData: Partial<Exam>): Promise<Exam> {
    const data = await apiClient.post<{ exam: Exam }>('/exams', examData);
    return data.exam;
  },

  async updateExam(id: string, examData: Partial<Exam>): Promise<Exam> {
    const data = await apiClient.put<{ exam: Exam }>(`/exams/${id}`, examData);
    return data.exam;
  },

  async deleteExam(id: string): Promise<void> {
    return apiClient.delete(`/exams/${id}`);
  },

  async publishExam(id: string): Promise<Exam> {
    const data = await apiClient.patch<{ exam: Exam }>(`/exams/${id}/publish`);
    return data.exam;
  },
};
