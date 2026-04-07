/**
 * Exam model and related interfaces
 * Represents exams in the MCQ examination system
 */

import { ExamStatus } from './enums';

/**
 * Exam entity interface
 * Represents an exam in the database
 */
export interface Exam {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  maxMarks: number;
  status: ExamStatus;
  groupId: string | null;
  createdAt: Date;
  updatedAt: Date;
  questions?: any[]; // Questions can be populated from Question model
}

/**
 * DTO for creating a new exam
 * Used by administrators to create exams
 */
export interface CreateExamDTO {
  title: string;
  description: string;
  durationMinutes: number;
  maxMarks?: number;
  groupId?: string;
}

/**
 * DTO for updating an existing exam
 * All fields are optional to allow partial updates
 */
export interface UpdateExamDTO {
  title?: string;
  description?: string;
  durationMinutes?: number;
  maxMarks?: number;
  status?: ExamStatus;
  groupId?: string | null;
}

/**
 * Exam filters for querying exams
 * Used for filtering and pagination
 */
export interface ExamFilters {
  status?: ExamStatus;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * Paginated result wrapper
 * Used for list endpoints with pagination
 */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
