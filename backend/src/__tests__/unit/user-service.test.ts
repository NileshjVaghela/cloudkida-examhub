import { userService } from '../../services/UserService';
import { UserRole } from '../../models';
import { initializeDatabase, closeDatabase, executeQuery } from '../../database/connection';

describe('UserService', () => {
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

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const result = await userService.register(userData);

      expect(result.user.email).toBe(userData.email);
      expect(result.user.role).toBe(UserRole.USER);
      expect(result.token).toBeDefined();
      expect(result.user.id).toBeDefined();
    });

    it('should throw error if email already exists', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      await userService.register(userData);

      await expect(userService.register(userData)).rejects.toThrow(
        'User with this email already exists'
      );
    });
  });

  describe('login', () => {
    it('should login with valid credentials', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      await userService.register(userData);

      const result = await userService.login(userData.email, userData.password);

      expect(result.user.email).toBe(userData.email);
      expect(result.token).toBeDefined();
    });

    it('should throw error with invalid email', async () => {
      await expect(
        userService.login('nonexistent@example.com', 'password123')
      ).rejects.toThrow('Invalid credentials');
    });

    it('should throw error with invalid password', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      await userService.register(userData);

      await expect(
        userService.login(userData.email, 'wrongpassword')
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('getUserById', () => {
    it('should get user by id', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const registered = await userService.register(userData);
      const user = await userService.getUserById(registered.user.id);

      expect(user.email).toBe(userData.email);
      expect(user.id).toBe(registered.user.id);
    });

    it('should throw error if user not found', async () => {
      await expect(
        userService.getUserById('non-existent-id')
      ).rejects.toThrow('User not found');
    });
  });

  describe('updateUser', () => {
    it('should update user email', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const registered = await userService.register(userData);
      const updated = await userService.updateUser(registered.user.id, {
        email: 'newemail@example.com',
      });

      expect(updated.email).toBe('newemail@example.com');
    });

    it('should update user password', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const registered = await userService.register(userData);
      await userService.updateUser(registered.user.id, {
        password: 'newpassword123',
      });

      const loginResult = await userService.login(userData.email, 'newpassword123');
      expect(loginResult.user.email).toBe(userData.email);
    });

    it('should throw error if user not found', async () => {
      await expect(
        userService.updateUser('non-existent-id', { email: 'new@example.com' })
      ).rejects.toThrow('User not found');
    });

    it('should throw error if email already in use', async () => {
      const user1 = {
        email: 'user1@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const user2 = {
        email: 'user2@example.com',
        password: 'password123',
        role: UserRole.USER,
      };

      const registered1 = await userService.register(user1);
      await userService.register(user2);

      await expect(
        userService.updateUser(registered1.user.id, { email: 'user2@example.com' })
      ).rejects.toThrow('Email already in use');
    });
  });
});
