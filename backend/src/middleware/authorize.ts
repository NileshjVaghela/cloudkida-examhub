import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../models';
import { CustomError } from './errorHandler';

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    throw new CustomError('Authentication required', 401);
  }
  next();
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    throw new CustomError('Authentication required', 401);
  }

  if (req.user.role !== UserRole.ADMIN) {
    throw new CustomError('Admin access required', 403);
  }

  next();
}
