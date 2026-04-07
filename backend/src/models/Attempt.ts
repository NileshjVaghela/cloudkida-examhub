/**
 * Attempt model and related interfaces
 */

import { AttemptStatus } from './enums';

export interface Attempt {
  id: string;
  userId: string;
  examId: string;
  startedAt: Date;
  submittedAt: Date | null;
  status: AttemptStatus;
  totalScore: number | null;
  percentage: number | null;
  createdAt: Date;
  answers?: AttemptAnswer[];
}

export interface AttemptAnswer {
  id: string;
  attemptId: string;
  questionId: string;
  selectedAnswerIndex: number | null; // backward compat
  selectedAnswerIndices: number[] | null;
  isCorrect: boolean | null;
  marksObtained: number | null;
  createdAt: Date;
}

export interface SaveAnswersDTO {
  answers: Array<{
    questionId: string;
    selectedAnswerIndex?: number;
    selectedAnswerIndices?: number[];
  }>;
}

export interface AttemptFilters {
  examId?: string;
  status?: AttemptStatus;
  page?: number;
  limit?: number;
}

export interface EvaluationResult {
  attemptId: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passStatus: 'pass' | 'fail';
  questionResults: QuestionResult[];
}

export interface QuestionResult {
  questionId: string;
  questionText: string;
  selectedAnswer: string | null;
  selectedAnswers: string[];
  correctAnswer: string;
  correctAnswers: string[];
  isCorrect: boolean;
  marksObtained: number;
  marksAvailable: number;
}

export interface Score {
  totalScore: number;
  maxScore: number;
  percentage: number;
}

export interface DetailedResult {
  attempt: Attempt;
  evaluation: EvaluationResult;
  examTitle: string;
  examDescription: string;
}
