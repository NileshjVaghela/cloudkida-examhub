/**
 * User model and related interfaces
 * Represents users in the MCQ examination system
 */

import { UserRole } from './enums';

/**
 * User entity interface
 * Represents a user in the database
 */
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * DTO for creating a new user
 * Used during user registration
 */
export interface CreateUserDTO {
  email: string;
  password: string;
  role?: UserRole;
}

/**
 * DTO for updating an existing user
 * All fields are optional to allow partial updates
 */
export interface UpdateUserDTO {
  email?: string;
  password?: string;
}

/**
 * User response interface
 * Used for API responses (excludes sensitive data)
 */
export interface UserResponse {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}
