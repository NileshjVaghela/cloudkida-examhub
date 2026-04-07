import { Request, Response, NextFunction } from 'express';
import { CustomError } from './errorHandler';

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  message?: string;
}

interface ClientData {
  count: number;
  resetTime: number;
}

// In-memory store for rate limiting (use Redis in production)
const clients = new Map<string, ClientData>();

// Cleanup expired entries every 5 minutes
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, data] of clients.entries()) {
    if (now > data.resetTime) {
      clients.delete(key);
    }
  }
}, 5 * 60 * 1000);

// Allow cleanup interval to be cleared for testing
export function clearRateLimitCleanup(): void {
  clearInterval(cleanupInterval);
}

export function rateLimit(config: RateLimitConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientId = req.ip || 'unknown';

    // Skip rate limiting for localhost in development
    if (clientId === '127.0.0.1' || clientId === '::1' || clientId === '::ffff:127.0.0.1' ||
        clientId === '172.17.0.1' || clientId?.startsWith('::ffff:172.')) {
      return next();
    }

    const now = Date.now();
    
    let clientData = clients.get(clientId);
    
    // Initialize or reset if window expired
    if (!clientData || now > clientData.resetTime) {
      clientData = {
        count: 0,
        resetTime: now + config.windowMs
      };
    }
    
    clientData.count++;
    clients.set(clientId, clientData);
    
    // Set rate limit headers
    const remaining = Math.max(0, config.maxRequests - clientData.count);
    const resetTime = Math.ceil(clientData.resetTime / 1000);
    
    res.set({
      'X-RateLimit-Limit': config.maxRequests.toString(),
      'X-RateLimit-Remaining': remaining.toString(),
      'X-RateLimit-Reset': resetTime.toString(),
    });
    
    // Check if limit exceeded
    if (clientData.count > config.maxRequests) {
      const retryAfter = Math.ceil((clientData.resetTime - now) / 1000);
      res.set('Retry-After', retryAfter.toString());
      
      throw new CustomError(
        config.message || 'Too many requests, please try again later',
        429
      );
    }
    
    next();
  };
}

// Predefined rate limit configurations
export const rateLimits = {
  // General API rate limit
  general: rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    message: 'Too many requests from this IP, please try again later'
  }),
  
  // Authentication endpoints (stricter)
  auth: rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 50,
    message: 'Too many authentication attempts, please try again later'
  }),
  
  // Exam submission (very strict)
  examSubmission: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 5,
    message: 'Too many exam submissions, please wait before trying again'
  }),
  
  // Admin operations (moderate)
  admin: rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 50,
    message: 'Too many admin requests, please try again later'
  })
};
