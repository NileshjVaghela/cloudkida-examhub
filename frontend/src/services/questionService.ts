import { apiClient } from './apiClient';
import { Question } from '../types/api';

export interface CreateQuestionRequest {
  examId: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  marks: number;
}

export interface AIGenerationRequest {
  topic: string;
  count: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const questionService = {
  async getQuestionsByExamId(examId: string): Promise<Question[]> {
    const data = await apiClient.get<{ questions: Question[] }>(`/exams/${examId}/questions`);
    return data.questions || [];
  },

  async getQuestionById(id: string): Promise<Question> {
    const data = await apiClient.get<{ question: Question }>(`/questions/${id}`);
    return data.question;
  },

  async createQuestion(questionData: CreateQuestionRequest): Promise<Question> {
    const { examId, ...body } = questionData;
    const data = await apiClient.post<{ question: Question }>(`/exams/${examId}/questions`, body);
    return data.question;
  },

  async updateQuestion(id: string, questionData: Partial<Question>): Promise<Question> {
    const data = await apiClient.put<{ question: Question }>(`/questions/${id}`, questionData);
    return data.question;
  },

  async deleteQuestion(id: string): Promise<void> {
    return apiClient.delete(`/questions/${id}`);
  },

  async bulkUpload(examId: string, questions: Omit<CreateQuestionRequest, 'examId'>[]): Promise<{ created: number; errors: { row: number; error: string }[]; questions: Question[] }> {
    return apiClient.post(`/exams/${examId}/questions/bulk`, { questions });
  },

  async generateQuestions(examId: string, request: AIGenerationRequest): Promise<Question[]> {
    const data = await apiClient.post<{ questions: Question[] }>('/questions/generate-ai', { examId, ...request });
    return data.questions || [];
  },
};
