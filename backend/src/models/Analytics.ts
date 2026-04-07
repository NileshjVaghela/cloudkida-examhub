/**
 * Analytics model interfaces
 * Used for admin dashboard and exam analytics
 */

/**
 * Dashboard statistics interface
 * Provides overview of system usage and performance
 */
export interface DashboardStats {
  totalExams: number;
  totalUsers: number;
  totalAttempts: number;
  totalQuestions: number;
  recentAttempts: number; // Last 30 days
  recentUsers: number; // Last 30 days
  completionRate: number; // Percentage
  averageScore: number; // Average score across all attempts
}

/**
 * Question-level analytics interface
 * Provides performance data for individual questions
 */
export interface QuestionAnalytics {
  questionId: string;
  questionText: string;
  totalAnswers: number;
  correctAnswers: number;
  accuracy: number; // Percentage
}

/**
 * Exam analytics interface
 * Provides detailed performance data for a specific exam
 */
export interface ExamAnalytics {
  examId: string;
  examTitle: string;
  totalAttempts: number;
  completedAttempts: number;
  completionRate: number; // Percentage
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passedAttempts: number;
  failedAttempts: number;
  passRate: number; // Percentage
  questionAnalytics: QuestionAnalytics[];
}
