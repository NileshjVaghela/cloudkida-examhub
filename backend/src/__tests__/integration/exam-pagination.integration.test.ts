import request from 'supertest';
import app from '../../app';
import { initializeDatabase, closeDatabase } from '../../database/connection';
import { getDatabaseConfig } from '../../config/database.config';

describe('Exam Pagination and Filtering', () => {
  let adminToken: string;

  beforeAll(async () => {
    await initializeDatabase(getDatabaseConfig());

    // Create admin user
    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'paginationadmin@example.com', password: 'password123' });
    
    const { executeQuery } = await import('../../database/connection');
    await executeQuery('UPDATE users SET role = ? WHERE email = ?', ['admin', 'paginationadmin@example.com']);
    
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'paginationadmin@example.com', password: 'password123' });
    adminToken = adminLoginRes.body.token;

    // Create multiple exams for testing
    for (let i = 1; i <= 12; i++) {
      await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: `Test Exam ${i}`,
          description: `Description for exam ${i}`,
          durationMinutes: 60
        });
    }

    // Publish some exams
    const examsRes = await request(app)
      .get('/api/v1/exams?limit=12')
      .set('Authorization', `Bearer ${adminToken}`);
    
    if (examsRes.body.exams && examsRes.body.exams.length > 0) {
      const examIds = examsRes.body.exams.slice(0, 4).map((e: any) => e.id);
      for (const id of examIds) {
        await request(app)
          .patch(`/api/v1/exams/${id}/publish`)
          .set('Authorization', `Bearer ${adminToken}`);
      }
    }
  });

  afterAll(async () => {
    await closeDatabase();
  });

  describe('Pagination', () => {
    it('should return first page with default limit', async () => {
      const response = await request(app)
        .get('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams).toBeDefined();
      expect(response.body.pagination).toBeDefined();
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(10);
      expect(response.body.exams.length).toBeLessThanOrEqual(10);
    });

    it('should return second page', async () => {
      const response = await request(app)
        .get('/api/v1/exams?page=2')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.pagination.page).toBe(2);
      expect(response.body.exams.length).toBeGreaterThan(0);
    });

    it('should respect custom limit', async () => {
      const response = await request(app)
        .get('/api/v1/exams?limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.pagination.limit).toBe(5);
      expect(response.body.exams.length).toBeLessThanOrEqual(5);
    });

    it('should return correct total count', async () => {
      const response = await request(app)
        .get('/api/v1/exams')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.pagination.total).toBe(12);
    });

    it('should calculate total pages correctly', async () => {
      const response = await request(app)
        .get('/api/v1/exams?limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.pagination.totalPages).toBe(3); // 12 exams / 5 per page = 2.4 -> 3 pages
    });
  });

  describe('Filtering', () => {
    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/v1/exams?status=published')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(4);
      response.body.exams.forEach((exam: any) => {
        expect(exam.status).toBe('published');
      });
    });

    it('should filter by draft status', async () => {
      const response = await request(app)
        .get('/api/v1/exams?status=draft')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(8);
      response.body.exams.forEach((exam: any) => {
        expect(exam.status).toBe('draft');
      });
    });

    it('should search by title', async () => {
      const response = await request(app)
        .get('/api/v1/exams?search=Exam 1')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBeGreaterThan(0);
      response.body.exams.forEach((exam: any) => {
        expect(exam.title.toLowerCase()).toContain('exam 1');
      });
    });

    it('should search by description', async () => {
      const response = await request(app)
        .get('/api/v1/exams?search=Description')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(10); // First page of all exams
    });

    it('should combine filters', async () => {
      const response = await request(app)
        .get('/api/v1/exams?status=published&limit=3')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(3);
      expect(response.body.pagination.total).toBe(4);
      response.body.exams.forEach((exam: any) => {
        expect(exam.status).toBe('published');
      });
    });

    it('should combine search and pagination', async () => {
      const response = await request(app)
        .get('/api/v1/exams?search=Exam&page=1&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(5);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(5);
    });
  });

  describe('Edge Cases', () => {
    it('should handle page beyond total pages', async () => {
      const response = await request(app)
        .get('/api/v1/exams?page=100')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(0);
    });

    it('should handle invalid page number', async () => {
      const response = await request(app)
        .get('/api/v1/exams?page=0')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.pagination.page).toBe(1); // Defaults to 1
    });

    it('should handle search with no results', async () => {
      const response = await request(app)
        .get('/api/v1/exams?search=NonExistentExam')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.exams.length).toBe(0);
      expect(response.body.pagination.total).toBe(0);
    });
  });
});
