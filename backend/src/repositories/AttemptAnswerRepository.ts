/**
 * AttemptAnswer Repository
 * Handles database operations for attempt answers
 */

import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { v4 as uuidv4 } from 'uuid';
import { executeQuery, beginTransaction, commitTransaction, rollbackTransaction } from '../database/connection';
import { AttemptAnswer } from '../models';

/**
 * AttemptAnswer repository class
 * Provides methods for CRUD operations on attempt answers
 */
export class AttemptAnswerRepository {
  private mapRow(row: any): AttemptAnswer {
    const indices = row.selectedAnswerIndices
      ? (typeof row.selectedAnswerIndices === 'string' ? JSON.parse(row.selectedAnswerIndices) : row.selectedAnswerIndices)
      : null;
    return {
      ...row,
      selectedAnswerIndices: indices,
      selectedAnswerIndex: indices ? indices[0] : null,
    } as AttemptAnswer;
  }
  /**
   * Create a new attempt answer
   * @param attemptId Attempt ID
   * @param questionId Question ID
   * @param selectedAnswerIndex Selected answer index (0-3)
   * @returns Created attempt answer
   */
  async create(
    attemptId: string,
    questionId: string,
    selectedAnswerIndex: number | number[]
  ): Promise<AttemptAnswer> {
    const id = uuidv4();
    const now = new Date();
    const indices = Array.isArray(selectedAnswerIndex) ? selectedAnswerIndex : [selectedAnswerIndex];

    const query = `
      INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_indices, created_at)
      VALUES (?, ?, ?, ?, ?)
    `;

    await executeQuery<ResultSetHeader>(query, [id, attemptId, questionId, JSON.stringify(indices), now]);

    return {
      id, attemptId, questionId,
      selectedAnswerIndex: indices[0],
      selectedAnswerIndices: indices,
      isCorrect: null, marksObtained: null, createdAt: now,
    };
  }

  /**
   * Update an attempt answer
   * @param id Answer ID
   * @param selectedAnswerIndex New selected answer index
   * @returns Updated attempt answer
   */
  async update(id: string, selectedAnswerIndex: number | number[]): Promise<AttemptAnswer> {
    const indices = Array.isArray(selectedAnswerIndex) ? selectedAnswerIndex : [selectedAnswerIndex];
    const query = `UPDATE attempt_answers SET selected_answer_indices = ? WHERE id = ?`;
    await executeQuery<ResultSetHeader>(query, [JSON.stringify(indices), id]);
    const answer = await this.findById(id);
    if (!answer) throw new Error(`Attempt answer with ID ${id} not found after update`);
    return answer;
  }

  /**
   * Find an attempt answer by ID
   * @param id Answer ID
   * @returns Attempt answer if found, null otherwise
   */
  async findById(id: string): Promise<AttemptAnswer | null> {
    const query = `
      SELECT 
        id, 
        attempt_id as attemptId, 
        question_id as questionId, 
        selected_answer_indices as selectedAnswerIndices, 
        is_correct as isCorrect, 
        marks_obtained as marksObtained, 
        created_at as createdAt
      FROM attempt_answers
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);

    if (rows.length === 0) {
      return null;
    }

    return this.mapRow(rows[0]);
  }

  /**
   * Find all answers for an attempt
   * @param attemptId Attempt ID
   * @returns Array of attempt answers
   */
  async findByAttemptId(attemptId: string): Promise<AttemptAnswer[]> {
    const query = `
      SELECT 
        id, 
        attempt_id as attemptId, 
        question_id as questionId, 
        selected_answer_indices as selectedAnswerIndices, 
        is_correct as isCorrect, 
        marks_obtained as marksObtained, 
        created_at as createdAt
      FROM attempt_answers
      WHERE attempt_id = ?
      ORDER BY created_at ASC
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [attemptId]);
    return rows.map(r => this.mapRow(r));
  }

  /**
   * Find an answer by attempt ID and question ID
   */
  async findByAttemptAndQuestion(
    attemptId: string,
    questionId: string
  ): Promise<AttemptAnswer | null> {
    const query = `
      SELECT 
        id, 
        attempt_id as attemptId, 
        question_id as questionId, 
        selected_answer_indices as selectedAnswerIndices, 
        is_correct as isCorrect, 
        marks_obtained as marksObtained, 
        created_at as createdAt
      FROM attempt_answers
      WHERE attempt_id = ? AND question_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [attemptId, questionId]);

    if (rows.length === 0) {
      return null;
    }

    return this.mapRow(rows[0]);
  }

  /**
   * Bulk upsert (insert or update) attempt answers
   * @param attemptId Attempt ID
   * @param answers Array of question IDs and selected answer indices
   * @returns Array of created/updated attempt answers
   */
  async bulkUpsert(
    attemptId: string,
    answers: Array<{ questionId: string; selectedAnswerIndex?: number; selectedAnswerIndices?: number[] }>
  ): Promise<AttemptAnswer[]> {
    const connection = await beginTransaction();

    try {
      const result: AttemptAnswer[] = [];

      for (const answer of answers) {
        const indices = answer.selectedAnswerIndices || [answer.selectedAnswerIndex!];
        const existingAnswer = await this.findByAttemptAndQuestion(attemptId, answer.questionId);

        if (existingAnswer) {
          const query = `UPDATE attempt_answers SET selected_answer_indices = ? WHERE id = ?`;
          await connection.execute(query, [JSON.stringify(indices), existingAnswer.id]);
          result.push({ ...existingAnswer, selectedAnswerIndices: indices, selectedAnswerIndex: indices[0] });
        } else {
          const id = uuidv4();
          const now = new Date();
          const query = `INSERT INTO attempt_answers (id, attempt_id, question_id, selected_answer_indices, created_at) VALUES (?, ?, ?, ?, ?)`;
          await connection.execute(query, [id, attemptId, answer.questionId, JSON.stringify(indices), now]);
          result.push({ id, attemptId, questionId: answer.questionId, selectedAnswerIndex: indices[0], selectedAnswerIndices: indices, isCorrect: null, marksObtained: null, createdAt: now });
        }
      }

      await commitTransaction(connection);
      return result;
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }

  /**
   * Update evaluation results for an answer
   * @param id Answer ID
   * @param isCorrect Whether the answer is correct
   * @param marksObtained Marks obtained for this answer
   * @returns Updated attempt answer
   */
  async updateEvaluation(
    id: string,
    isCorrect: boolean,
    marksObtained: number
  ): Promise<AttemptAnswer> {
    const query = `
      UPDATE attempt_answers
      SET is_correct = ?, marks_obtained = ?
      WHERE id = ?
    `;

    await executeQuery<ResultSetHeader>(query, [isCorrect, marksObtained, id]);

    // Fetch and return the updated answer
    const answer = await this.findById(id);
    if (!answer) {
      throw new Error(`Attempt answer with ID ${id} not found after update`);
    }

    return answer;
  }

  /**
   * Bulk update evaluation results
   * @param evaluations Array of answer IDs with their evaluation results
   */
  async bulkUpdateEvaluation(
    evaluations: Array<{ id: string; isCorrect: boolean; marksObtained: number }>
  ): Promise<void> {
    const connection = await beginTransaction();

    try {
      for (const evaluation of evaluations) {
        const query = `
          UPDATE attempt_answers
          SET is_correct = ?, marks_obtained = ?
          WHERE id = ?
        `;

        await connection.execute(query, [
          evaluation.isCorrect,
          evaluation.marksObtained,
          evaluation.id,
        ]);
      }

      await commitTransaction(connection);
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }

  /**
   * Delete all answers for an attempt
   * @param attemptId Attempt ID
   * @returns Number of deleted answers
   */
  async deleteByAttemptId(attemptId: string): Promise<number> {
    const query = `
      DELETE FROM attempt_answers
      WHERE attempt_id = ?
    `;

    const result = await executeQuery<ResultSetHeader>(query, [attemptId]);
    return result.affectedRows;
  }

  /**
   * Delete a specific answer
   * @param id Answer ID
   * @returns true if deleted, false if not found
   */
  async delete(id: string): Promise<boolean> {
    const query = `
      DELETE FROM attempt_answers
      WHERE id = ?
    `;

    const result = await executeQuery<ResultSetHeader>(query, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Get answer count for an attempt
   * @param attemptId Attempt ID
   * @returns Count of answers
   */
  async countByAttemptId(attemptId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM attempt_answers
      WHERE attempt_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [attemptId]);
    return rows[0].count;
  }

  /**
   * Get correct answer count for an attempt
   * @param attemptId Attempt ID
   * @returns Count of correct answers
   */
  async countCorrectByAttemptId(attemptId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM attempt_answers
      WHERE attempt_id = ? AND is_correct = true
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [attemptId]);
    return rows[0].count;
  }

  /**
   * Check if an answer exists
   * @param id Answer ID
   * @returns true if exists, false otherwise
   */
  async exists(id: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM attempt_answers
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);
    return rows[0].count > 0;
  }
}

// Export a singleton instance
export const attemptAnswerRepository = new AttemptAnswerRepository();
