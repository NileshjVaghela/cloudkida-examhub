/**
 * Question model and related interfaces
 */

export interface Question {
  id: string;
  examId: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number; // backward compat: first correct index
  correctAnswerIndices: number[]; // all correct indices
  marks: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateQuestionDTO {
  examId: string;
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex?: number; // backward compat
  correctAnswerIndices?: number[];
  marks: number;
}

export interface UpdateQuestionDTO {
  questionText?: string;
  options?: [string, string, string, string];
  correctAnswerIndex?: number;
  correctAnswerIndices?: number[];
  marks?: number;
}

export interface AIGenerationParams {
  topic: string;
  count: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface GeneratedQuestion {
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex: number;
  marks: number;
}
