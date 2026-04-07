import { Request, Response, NextFunction } from 'express';

interface RequestLog {
  timestamp: string;
  method: string;
  path: string;
  statusCode: number;
  duration: number;
  ip: string;
  userAgent?: string;
  userId?: string;
  contentLength?: number;
}

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();

  // Capture original end method
  const originalEnd = res.end;

  // Override end method to log when response is sent
  res.end = function(chunk?: any, encoding?: any): Response {
    const duration = Date.now() - startTime;
    
    const logData: RequestLog = {
      timestamp,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      ip: req.ip || 'unknown',
      userAgent: req.get('User-Agent'),
      userId: req.user?.id,
      contentLength: res.get('Content-Length') ? parseInt(res.get('Content-Length')!) : undefined,
    };

    // Log the request
    console.log('Request:', JSON.stringify(logData));

    // Call original end method
    return originalEnd.call(this, chunk, encoding);
  };

  next();
}
