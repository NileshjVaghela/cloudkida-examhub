/**
 * Database connection module
 * Manages MySQL database connections using connection pooling
 */

import mysql from 'mysql2/promise';
import fs from 'fs/promises';
import path from 'path';

/**
 * Database configuration interface
 */
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit?: number;
  waitForConnections?: boolean;
  queueLimit?: number;
  maxRetries?: number;
  retryDelay?: number;
}

/**
 * Database connection pool
 */
let pool: mysql.Pool | null = null;

/**
 * Sleep utility for retry delays
 * @param ms Milliseconds to sleep
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Initialize database connection pool with retry logic
 * @param config Database configuration
 * @returns Connection pool
 */
export async function initializeDatabase(config: DatabaseConfig): Promise<mysql.Pool> {
  if (pool) {
    return pool;
  }

  const maxRetries = config.maxRetries || 5;
  const retryDelay = config.retryDelay || 2000;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      pool = mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        connectionLimit: config.connectionLimit || 10,
        waitForConnections: config.waitForConnections !== false,
        queueLimit: config.queueLimit || 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0,
      });

      // Test the connection
      const connection = await pool.getConnection();
      await connection.ping();
      connection.release();

      console.log(`Database connection established successfully on attempt ${attempt}`);
      return pool;
    } catch (error) {
      lastError = error as Error;
      console.error(`Database connection attempt ${attempt} failed:`, error);
      
      if (attempt < maxRetries) {
        const delay = retryDelay * attempt; // Exponential backoff
        console.log(`Retrying in ${delay}ms...`);
        await sleep(delay);
      }
      
      // Clean up failed pool
      if (pool) {
        try {
          await pool.end();
        } catch (endError) {
          // Ignore errors when closing failed pool
        }
        pool = null;
      }
    }
  }

  throw new Error(
    `Failed to connect to database after ${maxRetries} attempts. Last error: ${lastError?.message}`
  );
}

/**
 * Get database connection pool
 * @returns Connection pool
 * @throws Error if pool is not initialized
 */
export function getDatabase(): mysql.Pool {
  if (!pool) {
    throw new Error('Database not initialized. Call initializeDatabase first.');
  }
  return pool;
}

/**
 * Close database connection pool
 */
export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Execute a query with parameters
 * @param query SQL query
 * @param params Query parameters
 * @returns Query results
 */
export async function executeQuery<T = any>(
  query: string,
  params?: any[]
): Promise<T> {
  const db = getDatabase();
  const [rows] = await db.execute(query, params);
  return rows as T;
}

/**
 * Begin a transaction
 * @returns Connection with transaction started
 */
export async function beginTransaction(): Promise<mysql.PoolConnection> {
  const db = getDatabase();
  const connection = await db.getConnection();
  await connection.beginTransaction();
  return connection;
}

/**
 * Commit a transaction
 * @param connection Connection with active transaction
 */
export async function commitTransaction(
  connection: mysql.PoolConnection
): Promise<void> {
  await connection.commit();
  connection.release();
}

/**
 * Rollback a transaction
 * @param connection Connection with active transaction
 */
export async function rollbackTransaction(
  connection: mysql.PoolConnection
): Promise<void> {
  await connection.rollback();
  connection.release();
}

/**
 * Run database migrations
 * Executes SQL migration files to set up the database schema
 * @param migrationsPath Path to migrations directory
 */
export async function runMigrations(migrationsPath?: string): Promise<void> {
  const db = getDatabase();
  const migrationDir = migrationsPath || path.join(__dirname, 'migrations');

  try {
    // Read all migration files
    const files = await fs.readdir(migrationDir);
    const sqlFiles = files
      .filter(file => file.endsWith('.sql'))
      .sort(); // Execute in alphabetical order

    console.log(`Found ${sqlFiles.length} migration files`);

    for (const file of sqlFiles) {
      console.log(`Running migration: ${file}`);
      const filePath = path.join(migrationDir, file);
      const sql = await fs.readFile(filePath, 'utf-8');

      // Split by semicolon and execute each statement
      const statements = sql
        .split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0);

      for (const statement of statements) {
        await db.query(statement);
      }

      console.log(`Migration ${file} completed successfully`);
    }

    console.log('All migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}

/**
 * Test database connection
 * @returns true if connection is successful, false otherwise
 */
export async function testConnection(): Promise<boolean> {
  try {
    const db = getDatabase();
    const connection = await db.getConnection();
    await connection.ping();
    connection.release();
    return true;
  } catch (error) {
    console.error('Database connection test failed:', error);
    return false;
  }
}
