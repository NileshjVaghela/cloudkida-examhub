import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { executeQuery } from '../database/connection';
import { User, UserRole } from '../models';

export class UserRepository {
  async createCognitoUser(id: string, email: string, role: UserRole): Promise<User> {
    const now = new Date();
    const query = `
      INSERT INTO users (id, email, password_hash, role, created_at, updated_at)
      VALUES (?, ?, '', ?, ?, ?)
      ON DUPLICATE KEY UPDATE email = VALUES(email), updated_at = VALUES(updated_at)
    `;
    await executeQuery<ResultSetHeader>(query, [id, email, role, now, now]);
    return { id, email, passwordHash: '', role, createdAt: now, updatedAt: now };
  }

  async findById(id: string): Promise<User | null> {
    const query = `
      SELECT id, email, password_hash as passwordHash, role, created_at as createdAt, updated_at as updatedAt
      FROM users WHERE id = ?
    `;
    const rows = await executeQuery<RowDataPacket[]>(query, [id]);
    return rows.length === 0 ? null : (rows[0] as User);
  }

  async findByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT id, email, password_hash as passwordHash, role, created_at as createdAt, updated_at as updatedAt
      FROM users WHERE email = ?
    `;
    const rows = await executeQuery<RowDataPacket[]>(query, [email]);
    return rows.length === 0 ? null : (rows[0] as User);
  }

  async existsByEmail(email: string): Promise<boolean> {
    const query = `SELECT COUNT(*) as count FROM users WHERE email = ?`;
    const rows = await executeQuery<RowDataPacket[]>(query, [email]);
    return rows[0].count > 0;
  }

  async findAll(page: number = 1, limit: number = 10): Promise<{ users: User[]; total: number }> {
    const offset = (page - 1) * limit;
    const countRows = await executeQuery<RowDataPacket[]>(`SELECT COUNT(*) as count FROM users`);
    const total = countRows[0].count;
    const query = `
      SELECT id, email, password_hash as passwordHash, role, created_at as createdAt, updated_at as updatedAt
      FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?
    `;
    const rows = await executeQuery<RowDataPacket[]>(query, [limit, offset]);
    return { users: rows as User[], total };
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await executeQuery<ResultSetHeader>(`DELETE FROM users WHERE id = ?`, [id]);
    return result.affectedRows > 0;
  }
}

export const userRepository = new UserRepository();
