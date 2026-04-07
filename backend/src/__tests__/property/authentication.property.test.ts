import * as fc from 'fast-check';
import { userService } from '../../services/UserService';
import { verifyToken } from '../../utils/jwt';
import { UserRole } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

// Feature: mcq-exam-app, Property 1: Valid credentials generate JWT tokens
// Feature: mcq-exam-app, Property 2: Invalid credentials are rejected
// Feature: mcq-exam-app, Property 5: Password hashing is enforced

describe('Authentication Property Tests', () => {
  beforeAll(async () => {
    await initializeDatabase({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER || 'mcq_user',
      password: process.env.DB_PASSWORD || 'mcq_password',
      database: process.env.DB_NAME || 'mcq_exam_db',
    });
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await executeQuery('DELETE FROM users', []);
  });

  describe('Property 1: Valid credentials generate JWT tokens', () => {
    it('should generate valid JWT tokens for any valid user credentials', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          fc.constantFrom(UserRole.USER, UserRole.ADMIN),
          async (email, password, role) => {
            // Register user
            const result = await userService.register({ email, password, role });

            // Token should be generated
            expect(result.token).toBeDefined();
            expect(typeof result.token).toBe('string');
            expect(result.token.length).toBeGreaterThan(0);

            // Token should be valid and contain user info
            const payload = verifyToken(result.token);
            expect(payload.userId).toBe(result.user.id);
            expect(payload.email).toBe(email);
            expect(payload.role).toBe(role);

            // Clean up for next iteration
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should generate valid JWT tokens on login with correct credentials', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          fc.constantFrom(UserRole.USER, UserRole.ADMIN),
          async (email, password, role) => {
            // Register user
            await userService.register({ email, password, role });

            // Login with same credentials
            const loginResult = await userService.login(email, password);

            // Token should be generated
            expect(loginResult.token).toBeDefined();
            expect(typeof loginResult.token).toBe('string');

            // Token should contain correct user info
            const payload = verifyToken(loginResult.token);
            expect(payload.email).toBe(email);
            expect(payload.role).toBe(role);

            // Clean up
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 2: Invalid credentials are rejected', () => {
    it('should reject login with wrong password', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, correctPassword, wrongPassword) => {
            fc.pre(correctPassword !== wrongPassword);

            // Register user
            await userService.register({
              email,
              password: correctPassword,
              role: UserRole.USER,
            });

            // Try login with wrong password
            await expect(
              userService.login(email, wrongPassword)
            ).rejects.toThrow('Invalid credentials');

            // Clean up
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should reject login with non-existent email', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password) => {
            // Try login without registering
            await expect(
              userService.login(email, password)
            ).rejects.toThrow('Invalid credentials');
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should reject registration with duplicate email', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password1, password2) => {
            // Register user first time
            await userService.register({
              email,
              password: password1,
              role: UserRole.USER,
            });

            // Try to register again with same email
            await expect(
              userService.register({
                email,
                password: password2,
                role: UserRole.USER,
              })
            ).rejects.toThrow('User with this email already exists');

            // Clean up
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  describe('Property 5: Password hashing is enforced', () => {
    it('should never store plaintext passwords', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password) => {
            // Register user
            await userService.register({
              email,
              password,
              role: UserRole.USER,
            });

            // Retrieve stored password hash from database
            const rows = await executeQuery<any[]>(
              'SELECT password_hash FROM users WHERE email = ?',
              [email]
            );

            expect(rows.length).toBe(1);
            const storedHash = rows[0].password_hash;

            // Stored value should not be the plaintext password
            expect(storedHash).not.toBe(password);

            // Stored value should be a bcrypt hash (starts with $2b$ or $2a$)
            expect(storedHash).toMatch(/^\$2[ab]\$/);

            // Hash should be 60 characters (bcrypt standard)
            expect(storedHash.length).toBe(60);

            // Clean up
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should generate different hashes for same password', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email1, email2, password) => {
            fc.pre(email1 !== email2);

            // Register two users with same password
            await userService.register({
              email: email1,
              password,
              role: UserRole.USER,
            });

            await userService.register({
              email: email2,
              password,
              role: UserRole.USER,
            });

            // Retrieve both hashes
            const rows = await executeQuery<any[]>(
              'SELECT password_hash FROM users WHERE email IN (?, ?)',
              [email1, email2]
            );

            expect(rows.length).toBe(2);
            const hash1 = rows[0].password_hash;
            const hash2 = rows[1].password_hash;

            // Hashes should be different (bcrypt uses salt)
            expect(hash1).not.toBe(hash2);

            // Clean up
            await executeQuery('DELETE FROM users WHERE email IN (?, ?)', [
              email1,
              email2,
            ]);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should verify passwords correctly despite hashing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password) => {
            // Register user
            await userService.register({
              email,
              password,
              role: UserRole.USER,
            });

            // Login should succeed with correct password
            const loginResult = await userService.login(email, password);
            expect(loginResult.token).toBeDefined();

            // Clean up
            await executeQuery('DELETE FROM users WHERE email = ?', [email]);
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});
