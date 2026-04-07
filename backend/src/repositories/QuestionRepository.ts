/**
 * Question Repository
 * Handles database operations for questions
 */

import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { v4 as uuidv4 } from 'uuid';
import { executeQuery, beginTransaction, commitTransaction, rollbackTransaction } from '../database/connection';
import { Question, CreateQuestionDTO, UpdateQuestionDTO } from '../models';
import { examRepository } from './ExamRepository';

/**
 * Question repository class
 * Provides methods for CRUD operations on questions
 */
export class QuestionRepository {
  /**
   * Create a new question
   * @param questionData Question data for creation
   * @returns Created question
   */
  async create(questionData: CreateQuestionDTO): Promise<Question> {
    const connection = await beginTransaction();

    try {
      const id = uuidv4();
      const now = new Date();

      // Store options as JSON
      const optionsJson = JSON.stringify(questionData.options);

      const query = `
        INSERT INTO questions (id, exam_id, question_text, options, correct_answer_indices, marks, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      // Normalize: accept both correctAnswerIndex and correctAnswerIndices
      const indices = questionData.correctAnswerIndices || [questionData.correctAnswerIndex!];

      const params = [
        id,
        questionData.examId,
        questionData.questionText,
        optionsJson,
        JSON.stringify(indices),
        questionData.marks,
        now,
        now,
      ];

      await connection.execute(query, params);

      // Update exam max marks
      await this.updateExamMaxMarks(questionData.examId, connection);

      await commitTransaction(connection);

      return {
        id,
        examId: questionData.examId,
        questionText: questionData.questionText,
        options: questionData.options,
        correctAnswerIndex: indices[0],
        correctAnswerIndices: indices,
        marks: questionData.marks,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }

  /**
   * Find a question by ID
   * @param id Question ID
   * @returns Question if found, null otherwise
   */
  async findById(id: string): Promise<Question | null> {
    const query = `
      SELECT 
        id, 
        exam_id as examId, 
        question_text as questionText, 
        options, 
        correct_answer_indices as correctAnswerIndices, 
        marks, 
        created_at as createdAt, 
        updated_at as updatedAt
      FROM questions
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    const indices = typeof row.correctAnswerIndices === 'string' ? JSON.parse(row.correctAnswerIndices) : row.correctAnswerIndices;
    return {
      ...row,
      options: typeof row.options === 'string' ? JSON.parse(row.options) : row.options,
      correctAnswerIndices: indices,
      correctAnswerIndex: indices[0],
    } as Question;
  }

  /**
   * Find all questions for an exam
   * @param examId Exam ID
   * @returns Array of questions
   */
  async findByExamId(examId: string): Promise<Question[]> {
    const query = `
      SELECT 
        id, 
        exam_id as examId, 
        question_text as questionText, 
        options, 
        correct_answer_indices as correctAnswerIndices, 
        marks, 
        created_at as createdAt, 
        updated_at as updatedAt
      FROM questions
      WHERE exam_id = ?
      ORDER BY created_at ASC
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [examId]);

    return rows.map(row => {
      const indices = typeof row.correctAnswerIndices === 'string' ? JSON.parse(row.correctAnswerIndices) : row.correctAnswerIndices;
      return {
        ...row,
        options: typeof row.options === 'string' ? JSON.parse(row.options) : row.options,
        correctAnswerIndices: indices,
        correctAnswerIndex: indices[0],
      };
    }) as Question[];
  }

  /**
   * Update a question
   * @param id Question ID
   * @param updates Question updates
   * @returns Updated question
   */
  async update(id: string, updates: UpdateQuestionDTO): Promise<Question> {
    const connection = await beginTransaction();

    try {
      // Get the current question to check if marks changed
      const currentQuestion = await this.findById(id);
      if (!currentQuestion) {
        throw new Error(`Question with ID ${id} not found`);
      }

      const updateFields: string[] = [];
      const params: any[] = [];

      if (updates.questionText !== undefined) {
        updateFields.push('question_text = ?');
        params.push(updates.questionText);
      }

      if (updates.options !== undefined) {
        updateFields.push('options = ?');
        params.push(JSON.stringify(updates.options));
      }

      if (updates.correctAnswerIndex !== undefined || updates.correctAnswerIndices !== undefined) {
        updateFields.push('correct_answer_indices = ?');
        const indices = updates.correctAnswerIndices || [updates.correctAnswerIndex!];
        params.push(JSON.stringify(indices));
      }

      if (updates.marks !== undefined) {
        updateFields.push('marks = ?');
        params.push(updates.marks);
      }

      // Always update the updated_at timestamp
      updateFields.push('updated_at = ?');
      params.push(new Date());

      // Add question ID as the last parameter
      params.push(id);

      const query = `
        UPDATE questions
        SET ${updateFields.join(', ')}
        WHERE id = ?
      `;

      await connection.execute(query, params);

      // If marks changed, update exam max marks
      if (updates.marks !== undefined && updates.marks !== currentQuestion.marks) {
        await this.updateExamMaxMarks(currentQuestion.examId, connection);
      }

      await commitTransaction(connection);

      // Fetch and return the updated question
      const question = await this.findById(id);
      if (!question) {
        throw new Error(`Question with ID ${id} not found after update`);
      }

      return question;
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }

  /**
   * Delete a question
   * @param id Question ID
   * @returns true if deleted, false if not found
   */
  async delete(id: string): Promise<boolean> {
    const connection = await beginTransaction();

    try {
      // Get the question to know which exam to update
      const question = await this.findById(id);
      if (!question) {
        await rollbackTransaction(connection);
        return false;
      }

      const query = `
        DELETE FROM questions
        WHERE id = ?
      `;

      const [result] = await connection.execute(query, [id]);
      const deleted = (result as ResultSetHeader).affectedRows > 0;

      if (deleted) {
        // Update exam max marks after deletion
        await this.updateExamMaxMarks(question.examId, connection);
      }

      await commitTransaction(connection);
      return deleted;
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }

  /**
   * Get question count for an exam
   * @param examId Exam ID
   * @returns Count of questions
   */
  async countByExamId(examId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count
      FROM questions
      WHERE exam_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [examId]);
    return rows[0].count;
  }

  /**
   * Get total marks for an exam
   * @param examId Exam ID
   * @returns Total marks from all questions
   */
  async getTotalMarksByExamId(examId: string): Promise<number> {
    const query = `
      SELECT COALESCE(SUM(marks), 0) as totalMarks
      FROM questions
      WHERE exam_id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [examId]);
    return rows[0].totalMarks;
  }

  /**
   * Update exam max marks based on question marks
   * @param examId Exam ID
   * @param connection Optional database connection (for transactions)
   */
  private async updateExamMaxMarks(
    examId: string,
    connection?: any
  ): Promise<void> {
    const query = `
      SELECT COALESCE(SUM(marks), 0) as totalMarks
      FROM questions
      WHERE exam_id = ?
    `;

    let totalMarks: number;

    if (connection) {
      const [rows] = await connection.execute(query, [examId]);
      totalMarks = rows[0].totalMarks;

      const updateQuery = `
        UPDATE exams
        SET max_marks = ?, updated_at = ?
        WHERE id = ?
      `;

      await connection.execute(updateQuery, [totalMarks, new Date(), examId]);
    } else {
      totalMarks = await this.getTotalMarksByExamId(examId);
      await examRepository.updateMaxMarks(examId, totalMarks);
    }
  }

  /**
   * Check if a question exists
   * @param id Question ID
   * @returns true if exists, false otherwise
   */
  async exists(id: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM questions
      WHERE id = ?
    `;

    const rows = await executeQuery<RowDataPacket[]>(query, [id]);
    return rows[0].count > 0;
  }

  /**
   * Bulk create questions
   * @param questions Array of question data
   * @returns Array of created questions
   */
  async bulkCreate(questions: CreateQuestionDTO[]): Promise<Question[]> {
    const connection = await beginTransaction();

    try {
      const createdQuestions: Question[] = [];

      for (const questionData of questions) {
        const id = uuidv4();
        const now = new Date();
        const optionsJson = JSON.stringify(questionData.options);
        const indices = questionData.correctAnswerIndices || [questionData.correctAnswerIndex!];

        const query = `
          INSERT INTO questions (id, exam_id, question_text, options, correct_answer_indices, marks, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const params = [
          id,
          questionData.examId,
          questionData.questionText,
          optionsJson,
          JSON.stringify(indices),
          questionData.marks,
          now,
          now,
        ];

        await connection.execute(query, params);

        createdQuestions.push({
          id,
          examId: questionData.examId,
          questionText: questionData.questionText,
          options: questionData.options,
          correctAnswerIndex: indices[0],
          correctAnswerIndices: indices,
          marks: questionData.marks,
          createdAt: now,
          updatedAt: now,
        });
      }

      // Update exam max marks if questions were added
      if (questions.length > 0) {
        await this.updateExamMaxMarks(questions[0].examId, connection);
      }

      await commitTransaction(connection);
      return createdQuestions;
    } catch (error) {
      await rollbackTransaction(connection);
      throw error;
    }
  }
}

// Export a singleton instance
export const questionRepository = new QuestionRepository();
