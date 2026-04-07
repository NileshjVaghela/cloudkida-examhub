import { Request, Response, NextFunction } from 'express';
import { xray, isXRayEnabled } from '../config/xray';

/**
 * X-Ray middleware to trace API requests
 */
export const xrayMiddleware = () => {
  if (isXRayEnabled) {
    // Use actual X-Ray middleware in production
    return [
      xray.express.openSegment('MCQ-Exam-API'),
      (req: Request, _res: Response, next: NextFunction) => {
        const segment = xray.getSegment();
        if (segment) {
          // Add request metadata to segment
          segment.addMetadata('request', {
            method: req.method,
            url: req.url,
            userAgent: req.get('User-Agent'),
            ip: req.ip
          });
          
          // Add user information if available
          if (req.user) {
            segment.addMetadata('user', {
              id: req.user.id,
              role: req.user.role
            });
          }
        }
        next();
      },
      xray.express.closeSegment()
    ];
  } else {
    // No-op middleware for local development
    return [(_req: Request, _res: Response, next: NextFunction) => next()];
  }
};

/**
 * Capture errors in X-Ray traces
 */
export const captureError = (error: Error, req?: Request) => {
  if (isXRayEnabled) {
    const segment = xray.getSegment();
    if (segment) {
      segment.addError(error);
      
      if (req) {
        segment.addMetadata('error_context', {
          method: req.method,
          url: req.url,
          body: req.body,
          params: req.params,
          query: req.query
        });
      }
    }
  }
};

/**
 * Create a subsegment for database operations
 */
export const captureDatabase = <T>(name: string, operation: () => Promise<T>): Promise<T> => {
  if (isXRayEnabled) {
    return xray.captureAsyncFunc(name, async (subsegment: any) => {
      try {
        const result = await operation();
        subsegment?.close();
        return result;
      } catch (error) {
        subsegment?.addError(error);
        subsegment?.close();
        throw error;
      }
    });
  } else {
    return operation();
  }
};

/**
 * Create a subsegment for external API calls
 */
export const captureExternalCall = <T>(name: string, operation: () => Promise<T>): Promise<T> => {
  if (isXRayEnabled) {
    return xray.captureAsyncFunc(name, async (subsegment: any) => {
      try {
        const result = await operation();
        subsegment?.close();
        return result;
      } catch (error) {
        subsegment?.addError(error);
        subsegment?.close();
        throw error;
      }
    });
  } else {
    return operation();
  }
};
