import { Request, Response, NextFunction } from 'express';

// Simple input sanitization middleware (without external dependencies)
export const sanitizeInput = (req: Request, _res: Response, next: NextFunction) => {
  // Sanitize request body
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }

  // Sanitize query parameters
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }

  // Sanitize URL parameters
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }

  next();
};

// Simple sanitization function
function sanitizeObject(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'string') {
    // Basic XSS prevention - remove script tags and dangerous characters
    return obj.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
              .replace(/[<>]/g, '');
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  if (typeof obj === 'object') {
    const sanitized: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        sanitized[key] = sanitizeObject(obj[key]);
      }
    }
    return sanitized;
  }

  return obj;
}

// Simple CSRF protection middleware
export const csrfProtection = (req: Request, _res: Response, next: NextFunction) => {
  // Skip CSRF for GET requests and health checks
  if (req.method === 'GET' || req.path === '/health') {
    return next();
  }

  // For now, just pass through - can be enhanced with session management
  next();
};

// Generate CSRF token
export const generateCSRFToken = (): string => {
  return require('crypto').randomBytes(32).toString('hex');
};
