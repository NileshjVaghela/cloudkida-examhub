/**
 * Audit log model and related interfaces
 * Represents audit logs for tracking admin operations
 */

import { OperationType, ResourceType } from './enums';

/**
 * Audit log entity interface
 * Represents an audit log entry in the database
 */
export interface AuditLog {
  id: string;
  userId: string;
  operationType: OperationType;
  resourceType: ResourceType;
  resourceId: string;
  details: Record<string, any> | null;
  createdAt: Date;
}

/**
 * DTO for creating an audit log entry
 * Used when logging admin operations
 */
export interface CreateAuditLogDTO {
  userId: string;
  operationType: OperationType;
  resourceType: ResourceType;
  resourceId: string;
  details?: Record<string, any>;
}
