/**
 * Attempt Repository
 * Handles database operations for exam attempts
 */

import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { v4 as uuidv4 } from 'uuid';
import { executeQuery } from '../database/connection';
import { Attempt, AttemptFilters, AttemptStatus } from '../models';

/**
 * Attempt repository class
 * Provides methods for CRUD operations on exam attempts
 */
export class AttemptRepository {
  /**
   * Create a new exam attempt
   * @param userId User ID
   * @param examId Exam ID
   * @returns Created attempt
   */
  async create(userId: string, examId: string): Promise<Attempt> {
    const id = uuidv4();
    const now = new Date();

    const query = `
      INSERT INTO exam_attempts (id, user_id, exam_id, started_at, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    const params = [
      id,
      userId,
      examId,
      now,
      AttemptStatus.IN_PROGRESS,
      now,
    ];

    await executeQuery<ResultSetHeader>(query, params);

    return {
      id,
      userId,
      examId,
      startedAt: now,
      submittedAt: null,
      status: AttemptStatus.IN_PROGRESS,
      totalScore: null,
      percentage: null,
      createdAt: now,
    };
  }

  /**
   * Find an attempt by ID
   * @param id Attempt ID
   * @returns Attempt if found, null otherwise
   */
  async findById(id: string): Promise<Attempt | null> {
    const query = `
      SELECT 
        id, 
        user_id as userId, 
        exam_id as examId, 
        started_at as startedAt, 
        submitted_at as submittedAt, 
        status, 
        total_score as totalScore, 
        percentage, 
        created_at as createdAt
      FROM exam_attempts
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);

    if (rows.length === 0) {
      return null;
    }

    return rows[0] as Attempt;
  }

  /**
   * Find all attempts by user ID
   * @param userId User ID
   * @param filters Optional filters
   * @returns Array of attempts
   */
  async findByUserId(userId: string, filters: AttemptFilters = {}): Promise<Attempt[]> {
    const whereConditions: string[] = ['user_id = ?'];
    const params: any[] = [userId];

    if (filters.examId) {
      whereConditions.push('exam_id = ?');
      params.push(filters.examId);
    }

    if (filters.status) {
      whereConditions.push('status = ?');
      params.push(filters.status);
    }

    const whereClause = whereConditions.join(' AND ');

    const query = `
      SELECT 
        id, 
        user_id as userId, 
        exam_id as examId, 
        started_at as startedAt, 
        submitted_at as submittedAt, 
        status, 
        total_score as totalScore, 
        percentage, 
        created_at as createdAt
      FROM exam_attempts
      WHERE ${whereClause}
      ORDER BY started_at DESC
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, params);
    return rows as Attempt[];
  }

  /**
   * Find all attempts by exam ID
   * @param examId Exam ID
   * @returns Array of attempts
   */
  async findByExamId(examId: string): Promise<Attempt[]> {
    const query = `
      SELECT 
        id, 
        user_id as userId, 
        exam_id as examId, 
        started_at as startedAt, 
        submitted_at as submittedAt, 
        status, 
        total_score as totalScore, 
        percentage, 
        created_at as createdAt
      FROM exam_attempts
      WHERE exam_id = ?
      ORDER BY started_at DESC
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [examId]);
    return rows as Attempt[];
  }

  /**
   * Update an attempt
   * @param id Attempt ID
   * @param updates Partial attempt data to update
   * @returns Updated attempt
   */
  async update(id: string, updates: Partial<Attempt>): Promise<Attempt> {
    const updateFields: string[] = [];
    const params: any[] = [];

    if (updates.submittedAt !== undefined) {
      updateFields.push('submitted_at = ?');
      params.push(updates.submittedAt);
    }

    if (updates.status !== undefined) {
      updateFields.push('status = ?');
      params.push(updates.status);
    }

    if (updates.totalScore !== undefined) {
      updateFields.push('total_score = ?');
      params.push(updates.totalScore);
    }

    if (updates.percentage !== undefined) {
      updateFields.push('percentage = ?');
      params.push(updates.percentage);
    }

    // Add attempt ID as the last parameter
    params.push(id);

    const query = `
      UPDATE exam_attempts
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `;

    await executeQuery<ResultSetHeader>(query, params);

    // Fetch and return the updated attempt
    const attempt = await this.findById(id);
    if (!attempt) {
      throw new Error(`Attempt with ID ${id} not found after update`);
    }

    return attempt;
  }

  /**
   * Check if user has an active attempt for an exam
   * @param userId User ID
   * @param examId Exam ID
   * @returns true if active attempt exists, false otherwise
   */
  async hasActiveAttempt(userId: string, examId: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM exam_attempts
      WHERE user_id = ? AND exam_id = ? AND status = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [
      userId,
      examId,
      AttemptStatus.IN_PROGRESS,
    ]);

    return rows[0].count > 0;
  }

  /**
   * Get active attempt for user and exam
   * @param userId User ID
   * @param examId Exam ID
   * @returns Active attempt if found, null otherwise
   */
  async getActiveAttempt(userId: string, examId: string): Promise<Attempt | null> {
    const query = `
      SELECT 
        id, 
        user_id as userId, 
        exam_id as examId, 
        started_at as startedAt, 
        submitted_at as submittedAt, 
        status, 
        total_score as totalScore, 
        percentage, 
        created_at as createdAt
      FROM exam_attempts
      WHERE user_id = ? AND exam_id = ? AND status = ?
      ORDER BY started_at DESC
      LIMIT 1
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [
      userId,
      examId,
      AttemptStatus.IN_PROGRESS,
    ]);

    if (rows.length === 0) {
      return null;
    }

    return rows[0] as Attempt;
  }

  /**
   * Submit an attempt
   * @param id Attempt ID
   * @param isAutoSubmit Whether this is an auto-submit (timer expired)
   * @returns Updated attempt
   */
  async submit(id: string, isAutoSubmit: boolean = false): Promise<Attempt> {
    const status = isAutoSubmit ? AttemptStatus.AUTO_SUBMITTED : AttemptStatus.SUBMITTED;

    return this.update(id, {
      submittedAt: new Date(),
      status,
    });
  }

  /**
   * Update attempt score and percentage
   * @param id Attempt ID
   * @param totalScore Total score obtained
   * @param percentage Percentage score
   * @returns Updated attempt
   */
  async updateScore(id: string, totalScore: number, percentage: number): Promise<Attempt> {
    return this.update(id, {
      totalScore,
      percentage,
    });
  }

  /**
   * Get attempt count for an exam
   * @param examId Exam ID
   * @returns Count of attempts
   */
  async countByExamId(examId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM exam_attempts
      WHERE exam_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [examId]);
    return rows[0].count;
  }

  /**
   * Get attempt count for a user
   * @param userId User ID
   * @returns Count of attempts
   */
  async countByUserId(userId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM exam_attempts
      WHERE user_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [userId]);
    return rows[0].count;
  }

  /**
   * Get average score for an exam
   * @param examId Exam ID
   * @returns Average percentage score
   */
  async getAverageScore(examId: string): Promise<number> {
    const query = `
      SELECT AVG(percentage) as avgScore
      FROM exam_attempts
      WHERE exam_id = ? AND status IN (?, ?)
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [
      examId,
      AttemptStatus.SUBMITTED,
      AttemptStatus.AUTO_SUBMITTED,
    ]);

    return rows[0].avgScore || 0;
  }

  /**
   * Delete an attempt
   * @param id Attempt ID
   * @returns true if deleted, false if not found
   */
  async delete(id: string): Promise<boolean> {
    const query = `
      DELETE FROM exam_attempts
      WHERE id = ?
    `;

    const result = await executeQuery<ResultSetHeader>(query, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Check if an attempt exists
   * @param id Attempt ID
   * @returns true if exists, false otherwise
   */
  async exists(id: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM exam_attempts
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);
    return rows[0].count > 0;
  }
}

// Export a singleton instance
export const attemptRepository = new AttemptRepository();
