/**
 * Exam Repository
 * Handles database operations for exams
 */

import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { v4 as uuidv4 } from 'uuid';
import { executeQuery } from '../database/connection';
import { Exam, CreateExamDTO, UpdateExamDTO, ExamFilters, PaginatedResult, ExamStatus } from '../models';

/**
 * Exam repository class
 * Provides methods for CRUD operations on exams
 */
export class ExamRepository {
  /**
   * Create a new exam
   * @param examData Exam data for creation
   * @returns Created exam
   */
  async create(examData: CreateExamDTO): Promise<Exam> {
    const id = uuidv4();
    const now = new Date();
    const maxMarks = examData.maxMarks || 0;

    const query = `
      INSERT INTO exams (id, title, description, duration_minutes, max_marks, status, group_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      id,
      examData.title,
      examData.description,
      examData.durationMinutes,
      maxMarks,
      ExamStatus.DRAFT,
      examData.groupId || null,
      now,
      now,
    ];

    await executeQuery<ResultSetHeader>(query, params);

    return {
      id,
      title: examData.title,
      description: examData.description,
      durationMinutes: examData.durationMinutes,
      maxMarks,
      status: ExamStatus.DRAFT,
      groupId: examData.groupId || null,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Find an exam by ID
   * @param id Exam ID
   * @returns Exam if found, null otherwise
   */
  async findById(id: string): Promise<Exam | null> {
    const query = `
      SELECT 
        id, 
        title, 
        description, 
        duration_minutes as durationMinutes, 
        max_marks as maxMarks, 
        status,
        group_id as groupId, 
        created_at as createdAt, 
        updated_at as updatedAt
      FROM exams
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);

    if (rows.length === 0) {
      return null;
    }

    return rows[0] as Exam;
  }

  /**
   * Find all exams with filtering and pagination
   * @param filters Exam filters
   * @returns Paginated exam results
   */
  async findAll(filters: ExamFilters = {}): Promise<PaginatedResult<Exam>> {
    const page = Math.max(1, parseInt(String(filters.page || 1)));
    const limit = Math.max(1, Math.min(100, parseInt(String(filters.limit || 10))));
    const offset = (page - 1) * limit;

    // Build WHERE clause
    const whereConditions: string[] = [];
    const params: any[] = [];

    if (filters.status) {
      whereConditions.push('status = ?');
      params.push(filters.status);
    }

    if (filters.search) {
      whereConditions.push('(title LIKE ? OR description LIKE ?)');
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // Get total count
    const countQuery = `SELECT COUNT(*) as count FROM exams ${whereClause}`;
    const countRows = await executeQuery<RowDataPacket[]>(countQuery, params);
    const total = countRows[0].count;

    // Get paginated exams
    const query = `
      SELECT 
        id, 
        title, 
        description, 
        duration_minutes as durationMinutes, 
        max_marks as maxMarks, 
        status,
        group_id as groupId, 
        created_at as createdAt, 
        updated_at as updatedAt
      FROM exams
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [...params, String(limit), String(offset)]);

    return {
      data: rows as Exam[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Find all published exams
   * @returns Array of published exams
   */
  async findPublished(): Promise<Exam[]> {
    const query = `
      SELECT 
        id, 
        title, 
        description, 
        duration_minutes as durationMinutes, 
        max_marks as maxMarks, 
        status,
        group_id as groupId, 
        created_at as createdAt, 
        updated_at as updatedAt
      FROM exams
      WHERE status = ?
      ORDER BY created_at DESC
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [ExamStatus.PUBLISHED]);
    return rows as Exam[];
  }

  /**
   * Update an exam
   * @param id Exam ID
   * @param updates Exam updates
   * @returns Updated exam
   */
  async update(id: string, updates: UpdateExamDTO): Promise<Exam> {
    const updateFields: string[] = [];
    const params: any[] = [];

    if (updates.title !== undefined) {
      updateFields.push('title = ?');
      params.push(updates.title);
    }

    if (updates.description !== undefined) {
      updateFields.push('description = ?');
      params.push(updates.description);
    }

    if (updates.durationMinutes !== undefined) {
      updateFields.push('duration_minutes = ?');
      params.push(updates.durationMinutes);
    }

    if (updates.maxMarks !== undefined) {
      updateFields.push('max_marks = ?');
      params.push(updates.maxMarks);
    }

    if (updates.status !== undefined) {
      updateFields.push('status = ?');
      params.push(updates.status);
    }

    if (updates.groupId !== undefined) {
      updateFields.push('group_id = ?');
      params.push(updates.groupId);
    }

    // Always update the updated_at timestamp
    updateFields.push('updated_at = ?');
    params.push(new Date());

    // Add exam ID as the last parameter
    params.push(id);

    const query = `
      UPDATE exams
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `;

    await executeQuery<ResultSetHeader>(query, params);

    // Fetch and return the updated exam
    const exam = await this.findById(id);
    if (!exam) {
      throw new Error(`Exam with ID ${id} not found after update`);
    }

    return exam;
  }

  /**
   * Delete an exam
   * @param id Exam ID
   * @returns true if deleted, false if not found
   */
  async delete(id: string): Promise<boolean> {
    const query = `
      DELETE FROM exams
      WHERE id = ?
    `;

    const result = await executeQuery<ResultSetHeader>(query, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Update exam status
   * @param id Exam ID
   * @param status New status
   * @returns Updated exam
   */
  async updateStatus(id: string, status: ExamStatus): Promise<Exam> {
    return this.update(id, { status });
  }

  /**
   * Check if an exam exists
   * @param id Exam ID
   * @returns true if exists, false otherwise
   */
  async exists(id: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM exams
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);
    return rows[0].count > 0;
  }

  /**
   * Get exam count by status
   * @param status Exam status
   * @returns Count of exams with the given status
   */
  async countByStatus(status: ExamStatus): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM exams
      WHERE status = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [status]);
    return rows[0].count;
  }

  /**
   * Update exam max marks
   * Used when questions are added or removed
   * @param id Exam ID
   * @param maxMarks New max marks
   */
  async updateMaxMarks(id: string, maxMarks: number): Promise<void> {
    const query = `
      UPDATE exams
      SET max_marks = ?, updated_at = ?
      WHERE id = ?
    `;

    await executeQuery<ResultSetHeader>(query, [maxMarks, new Date(), id]);
  }
}

// Export a singleton instance
export const examRepository = new ExamRepository();
