import { apiClient } from './apiClient';
import { Question, AttemptAnswer } from '../types/api';

export const attemptService = {
  async getAttemptQuestions(examId: string): Promise<Question[]> {
    const data = await apiClient.get<{ questions: Question[] }>(`/exams/${examId}/questions`);
    return data.questions || [];
  },

  async getSavedAnswers(attemptId: string): Promise<AttemptAnswer[]> {
    const data = await apiClient.get<{ answers: AttemptAnswer[] }>(`/attempts/${attemptId}/answers`);
    return data.answers || [];
  },

  async saveAnswers(attemptId: string, answers: AttemptAnswer[]): Promise<void> {
    // Send selectedAnswerIndices for multi-answer support
    const payload = answers.map(a => ({
      questionId: a.questionId,
      selectedAnswerIndices: a.selectedAnswerIndices && a.selectedAnswerIndices.length > 0
        ? a.selectedAnswerIndices
        : a.selectedAnswerIndex !== undefined && a.selectedAnswerIndex >= 0
          ? [a.selectedAnswerIndex]
          : undefined,
    })).filter(a => a.selectedAnswerIndices);
    return apiClient.put(`/attempts/${attemptId}/answers`, { answers: payload });
  },

  async submitAttempt(attemptId: string): Promise<void> {
    return apiClient.post(`/attempts/${attemptId}/submit`);
  },
};
