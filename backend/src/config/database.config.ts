import { DatabaseConfig } from '../database/connection';

export function getDatabaseConfig(): DatabaseConfig {
  if (!process.env.DB_PASSWORD) {
    throw new Error('DB_PASSWORD environment variable is required');
  }
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'mcq_user',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'mcq_exam_db',
    connectionLimit: 10,
    waitForConnections: true,
    maxRetries: 5,
    retryDelay: 2000
  };
}
