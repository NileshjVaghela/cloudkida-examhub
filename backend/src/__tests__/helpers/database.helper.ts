/**
 * Database test helpers
 * Utilities for setting up and tearing down test database
 */

import { randomUUID } from 'crypto';
import {
  initializeDatabase,
  closeDatabase,
  executeQuery,
  getDatabase,
} from '../../database/connection';
import { UserRole, ExamStatus, AttemptStatus } from '../../models';

/**
 * Initialize test database connection
 */
export async function setupTestDatabase(): Promise<void> {
  const config = {
    host: process.env.DB_HOST || 'test-database',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'mcq_user',
    password: process.env.DB_PASSWORD || 'mcq_password',
    database: process.env.DB_NAME || 'mcq_exam_db',
    connectionLimit: 5,
  };

  initializeDatabase(config);

  // Wait for database to be ready
  let retries = 10;
  while (retries > 0) {
    try {
      await executeQuery('SELECT 1');
      break;
    } catch (error) {
      retries--;
      if (retries === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

/**
 * Clean up test database
 */
export async function teardownTestDatabase(): Promise<void> {
  await closeDatabase();
}

/**
 * Clear all data from tables
 */
export async function clearAllTables(): Promise<void> {
  const db = getDatabase();
  const connection = await db.getConnection();

  try {
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE attempt_answers');
    await connection.query('TRUNCATE TABLE exam_attempts');
    await connection.query('TRUNCATE TABLE questions');
    await connection.query('TRUNCATE TABLE exams');
    await connection.query('TRUNCATE TABLE audit_logs');
    await connection.query('TRUNCATE TABLE users');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    connection.release();
  }
}

/**
 * Create a test user
 */
export async function createTestUser(
  overrides?: Partial<{
    id: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }>
): Promise<{ id: string; email: string; role: UserRole }> {
  const id = overrides?.id || randomUUID();
  const email = overrides?.email || `test-${randomUUID()}@example.com`;
  const passwordHash = overrides?.passwordHash || 'hashed_password';
  const role = overrides?.role || UserRole.USER;

  await executeQuery(
    'INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [id, email, passwordHash, role]
  );

  return { id, email, role };
}

/**
 * Create a test exam
 */
export async function createTestExam(
  overrides?: Partial<{
    id: string;
    title: string;
    description: string;
    durationMinutes: number;
    maxMarks: number;
    status: ExamStatus;
  }>
): Promise<{
  id: string;
  title: string;
  durationMinutes: number;
  maxMarks: number;
  status: ExamStatus;
}> {
  const id = overrides?.id || randomUUID();
  const title = overrides?.title || `Test Exam ${randomUUID()}`;
  const description = overrides?.description || 'Test exam description';
  const durationMinutes = overrides?.durationMinutes || 60;
  const maxMarks = overrides?.maxMarks || 100;
  const status = overrides?.status || ExamStatus.DRAFT;

  await executeQuery(
    'INSERT INTO exams (id, title, description, duration_minutes, max_marks, status) VALUES (?, ?, ?, ?, ?, ?)',
    [id, title, description, durationMinutes, maxMarks, status]
  );

  return { id, title, durationMinutes, maxMarks, status };
}

/**
 * Create a test question
 */
export async function createTestQuestion(
  examId: string,
  overrides?: Partial<{
    id: string;
    questionText: string;
    options: string[];
    correctAnswerIndex: number;
    marks: number;
  }>
): Promise<{
  id: string;
  examId: string;
  questionText: string;
  correctAnswerIndex: number;
  marks: number;
}> {
  const id = overrides?.id || randomUUID();
  const questionText =
    overrides?.questionText || `Test question ${randomUUID()}?`;
  const options = overrides?.options || [
    'Option A',
    'Option B',
    'Option C',
    'Option D',
  ];
  const correctAnswerIndex = overrides?.correctAnswerIndex ?? 0;
  const marks = overrides?.marks || 10;

  await executeQuery(
    'INSERT INTO questions (id, exam_id, question_text, options, correct_answer_index, marks) VALUES (?, ?, ?, ?, ?, ?)',
    [id, examId, questionText, JSON.stringify(options), correctAnswerIndex, marks]
  );

  return { id, examId, questionText, correctAnswerIndex, marks };
}

/**
 * Create a test exam attempt
 */
export async function createTestAttempt(
  userId: string,
  examId: string,
  overrides?: Partial<{
    id: string;
    status: AttemptStatus;
    totalScore: number | null;
    percentage: number | null;
  }>
): Promise<{
  id: string;
  userId: string;
  examId: string;
  status: AttemptStatus;
}> {
  const id = overrides?.id || randomUUID();
  const status = overrides?.status || AttemptStatus.IN_PROGRESS;
  const totalScore = overrides?.totalScore ?? null;
  const percentage = overrides?.percentage ?? null;

  await executeQuery(
    'INSERT INTO exam_attempts (id, user_id, exam_id, status, total_score, percentage) VALUES (?, ?, ?, ?, ?, ?)',
    [id, userId, examId, status, totalScore, percentage]
  );

  return { id, userId, examId, status };
}

/**
 * Generate a valid UUID
 */
export function generateUUID(): string {
  return randomUUID();
}

/**
 * Generate a non-existent UUID (for testing foreign key constraints)
 */
export function generateNonExistentUUID(): string {
  return '00000000-0000-0000-0000-000000000000';
}
