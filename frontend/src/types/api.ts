export interface User {
  id: string;
  email: string;
  role: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  duration: number;
  durationMinutes: number;
  totalMarks: number;
  maxMarks: number;
  status: string;
  groupId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExamGroup {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  examCount?: number;
  children?: ExamGroup[];
  createdAt: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  examId: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  correctAnswerIndices?: number[];
  marks: number;
  createdAt: string;
  updatedAt: string;
}

export interface Attempt {
  id: string;
  examId: string;
  userId: string;
  status: string;
  startedAt: string;
  submittedAt?: string;
  totalScore?: number;
  score?: number;
  percentage?: number;
}

export interface AttemptAnswer {
  questionId: string;
  selectedAnswerIndex?: number;
  selectedAnswerIndices?: number[];
}

export interface AttemptResult {
  attempt: Attempt;
  answers: {
    questionId: string;
    selectedAnswerIndex: number;
    correctAnswerIndex: number;
    isCorrect: boolean;
    marks: number;
  }[];
  totalScore: number;
  percentage: number;
}

export interface DashboardStats {
  totalUsers: number;
  totalExams: number;
  totalAttempts: number;
  averageScore: number;
}

export interface ExamAnalytics {
  examId: string;
  totalAttempts: number;
  averageScore: number;
  passRate: number;
  questionAnalytics: {
    questionId: string;
    correctAnswers: number;
    totalAnswers: number;
    accuracy: number;
  }[];
}
