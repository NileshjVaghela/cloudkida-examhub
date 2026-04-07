/**
 * Enums for MCQ Examination Web Application
 * These enums define the valid values for various entity states
 */

/**
 * User role enumeration
 * Defines the two types of users in the system
 */
export enum UserRole {
  ADMIN = 'admin',
  USER = 'user'
}

/**
 * Exam status enumeration
 * Defines the lifecycle states of an exam
 */
export enum ExamStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived'
}

/**
 * Exam attempt status enumeration
 * Defines the states of an exam attempt
 */
export enum AttemptStatus {
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
  AUTO_SUBMITTED = 'auto_submitted'
}

/**
 * Audit log operation type enumeration
 * Defines the types of operations that can be logged
 */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  PUBLISH = 'publish',
  UNPUBLISH = 'unpublish'
}

/**
 * Audit log resource type enumeration
 * Defines the types of resources that can be audited
 */
export enum ResourceType {
  EXAM = 'exam',
  QUESTION = 'question',
  USER = 'user'
}
