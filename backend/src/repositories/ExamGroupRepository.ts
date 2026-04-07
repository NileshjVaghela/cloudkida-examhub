import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { v4 as uuidv4 } from 'uuid';
import { executeQuery } from '../database/connection';
import { ExamGroup, CreateExamGroupDTO, UpdateExamGroupDTO } from '../models';

export class ExamGroupRepository {
  async create(data: CreateExamGroupDTO): Promise<ExamGroup> {
    const id = uuidv4();
    const now = new Date();
    await executeQuery<ResultSetHeader>(
      'INSERT INTO exam_groups (id, name, description, parent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, data.name, data.description || null, data.parentId || null, now, now]
    );
    return { id, name: data.name, description: data.description || null, parentId: data.parentId || null, createdAt: now, updatedAt: now };
  }

  async findById(id: string): Promise<ExamGroup | null> {
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT id, name, description, parent_id as parentId, created_at as createdAt, updated_at as updatedAt FROM exam_groups WHERE id = ?',
      [id]
    );
    return rows.length ? rows[0] as ExamGroup : null;
  }

  async findAll(): Promise<ExamGroup[]> {
    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT g.id, g.name, g.description, g.parent_id as parentId, g.created_at as createdAt, g.updated_at as updatedAt,
       (SELECT COUNT(*) FROM exams WHERE group_id = g.id) as examCount
       FROM exam_groups g ORDER BY g.name`
    );
    return rows as ExamGroup[];
  }

  async findTree(): Promise<ExamGroup[]> {
    const all = await this.findAll();
    const map = new Map(all.map(g => [g.id, { ...g, children: [] as ExamGroup[] }]));
    const roots: ExamGroup[] = [];
    for (const g of map.values()) {
      if (g.parentId && map.has(g.parentId)) {
        map.get(g.parentId)!.children!.push(g);
      } else {
        roots.push(g);
      }
    }
    return roots;
  }

  async update(id: string, data: UpdateExamGroupDTO): Promise<ExamGroup | null> {
    const fields: string[] = [];
    const params: any[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
    if (data.parentId !== undefined) { fields.push('parent_id = ?'); params.push(data.parentId); }
    if (!fields.length) return this.findById(id);
    fields.push('updated_at = ?'); params.push(new Date()); params.push(id);
    await executeQuery<ResultSetHeader>(`UPDATE exam_groups SET ${fields.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await executeQuery<ResultSetHeader>('DELETE FROM exam_groups WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }
}

export const examGroupRepository = new ExamGroupRepository();
