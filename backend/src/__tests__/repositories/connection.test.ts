/**
 * Database connection tests
 * Tests the database connection and initialization
 */

import { initializeDatabase, testConnection, closeDatabase } from '../../database/connection';

describe('Database Connection', () => {
  afterAll(async () => {
    await closeDatabase();
  });

  it('should initialize database connection with retry logic', async () => {
    const config = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'mcq_exam_db_test',
      maxRetries: 3,
      retryDelay: 1000,
    };

    const pool = await initializeDatabase(config);
    expect(pool).toBeDefined();
  });

  it('should test database connection successfully', async () => {
    const isConnected = await testConnection();
    expect(isConnected).toBe(true);
  });
});
