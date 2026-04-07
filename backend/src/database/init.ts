/**
 * Database initialization script
 * Sets up the database connection and runs migrations
 */

import { initializeDatabase, runMigrations, testConnection } from './connection';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Initialize the database with configuration from environment variables
 */
export async function initDatabase(): Promise<void> {
  try {
    console.log('Initializing database connection...');

    // Initialize connection pool with retry logic
    await initializeDatabase({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'mcq_exam_db',
      connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
      maxRetries: parseInt(process.env.DB_MAX_RETRIES || '5', 10),
      retryDelay: parseInt(process.env.DB_RETRY_DELAY || '2000', 10),
    });

    console.log('Database connection pool created successfully');

    // Test the connection
    const isConnected = await testConnection();
    if (!isConnected) {
      throw new Error('Database connection test failed');
    }

    console.log('Database connection test passed');

    // Run migrations if enabled
    if (process.env.RUN_MIGRATIONS !== 'false') {
      console.log('Running database migrations...');
      await runMigrations();
      console.log('Database migrations completed');
    }

    console.log('Database initialization completed successfully');
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

/**
 * Main function to run when script is executed directly
 */
async function main(): Promise<void> {
  try {
    await initDatabase();
    console.log('Database setup complete');
    process.exit(0);
  } catch (error) {
    console.error('Database setup failed:', error);
    process.exit(1);
  }
}

// Run main function if this script is executed directly
if (require.main === module) {
  main();
}
