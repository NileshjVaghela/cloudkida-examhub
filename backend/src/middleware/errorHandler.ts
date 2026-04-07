import { Request, Response, NextFunction } from 'express';
import { ValidationError } from 'joi';
import { captureError } from './xray';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export class CustomError extends Error implements AppError {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const globalErrorHandler = (
  error: AppError | ValidationError | Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Capture error in X-Ray trace
  captureError(error, req);

  let statusCode = 500;
  let message = 'Internal Server Error';
  let details: any = undefined;

  // Handle Joi validation errors
  if (error.name === 'ValidationError' && 'details' in error) {
    statusCode = 400;
    message = 'Validation Error';
    details = (error as ValidationError).details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
    }));
  }
  // Handle custom application errors
  else if (error instanceof CustomError || ('statusCode' in error && error.statusCode)) {
    statusCode = (error as AppError).statusCode || 500;
    message = error.message;
  }
  // Handle JWT errors
  else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }
  else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }
  // Handle database errors
  else if (error.message.includes('Duplicate entry')) {
    statusCode = 409;
    message = 'Resource already exists';
  }
  else if (error.message.includes('foreign key constraint')) {
    statusCode = 400;
    message = 'Invalid reference to related resource';
  }

  // Log error with context
  console.error('Error occurred:', {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    statusCode,
    message: error.message,
    stack: error.stack,
    body: req.body,
    params: req.params,
    query: req.query,
  });

  // Send error response
  const response: any = {
    error: {
      message,
      statusCode,
      timestamp: new Date().toISOString(),
    }
  };

  if (details) {
    response.error.details = details;
  }

  // Include stack trace in development
  if (process.env.NODE_ENV === 'development') {
    response.error.stack = error.stack;
  }

  res.status(statusCode).json(response);
};

// 404 handler for unmatched routes
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: {
      message: `Route ${req.method} ${req.path} not found`,
      statusCode: 404,
      timestamp: new Date().toISOString(),
    }
  });
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
