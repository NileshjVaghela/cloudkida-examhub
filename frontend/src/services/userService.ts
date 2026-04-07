import { apiClient } from './apiClient';
import { Exam, Attempt } from '../types/api';

export const userService = {
  async getPublishedExams(): Promise<Exam[]> {
    const data = await apiClient.get<{ exams: Exam[] }>('/exams');
    return data.exams || [];
  },

  async getUserAttempts(): Promise<Attempt[]> {
    const meData = await apiClient.get<{ user: { id: string } }>('/auth/me');
    const data = await apiClient.get<{ attempts: Attempt[] }>(`/users/${meData.user.id}/attempts`);
    return data.attempts || [];
  },

  async startExam(examId: string): Promise<Attempt> {
    const data = await apiClient.post<{ attempt: Attempt }>(`/exams/${examId}/attempts`);
    return data.attempt;
  },
};
