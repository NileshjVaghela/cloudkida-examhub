import { apiClient } from './apiClient';
import { Attempt, AttemptResult } from '../types/api';

export const resultsService = {
  async getExamAttempts(examId: string): Promise<Attempt[]> {
    const data = await apiClient.get<{ attempts: Attempt[] }>(`/exams/${examId}/attempts`);
    return data.attempts || [];
  },

  async getAttemptResults(attemptId: string): Promise<AttemptResult> {
    const data = await apiClient.get<{ results: AttemptResult }>(`/attempts/${attemptId}/results`);
    return data.results;
  },

  async getUserAttempts(userId: string): Promise<Attempt[]> {
    const data = await apiClient.get<{ attempts: Attempt[] }>(`/users/${userId}/attempts`);
    return data.attempts || [];
  },
};
