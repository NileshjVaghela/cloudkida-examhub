import { xrayMiddleware, captureError, captureDatabase, captureExternalCall } from '../../middleware/xray';
import { isXRayEnabled } from '../../config/xray';

// Mock the X-Ray configuration
jest.mock('../../config/xray', () => ({
  isXRayEnabled: false,
  xray: {
    captureFunc: jest.fn((_name: string, fn: Function) => fn()),
    captureAsyncFunc: jest.fn((_name: string, fn: Function) => fn()),
    getSegment: jest.fn(() => null),
    setSegment: jest.fn(),
    middleware: {
      express: {
        openSegment: jest.fn(() => (_req: any, _res: any, next: any) => next()),
        closeSegment: jest.fn(() => (_req: any, _res: any, next: any) => next())
      }
    },
    express: {
      openSegment: jest.fn(() => (_req: any, _res: any, next: any) => next()),
      closeSegment: jest.fn(() => (_req: any, _res: any, next: any) => next())
    }
  }
}));

describe('X-Ray Integration', () => {
  describe('X-Ray Middleware', () => {
    it('should return no-op middleware when X-Ray is disabled', () => {
      const middleware = xrayMiddleware();
      expect(middleware).toHaveLength(1);
      expect(typeof middleware[0]).toBe('function');
    });

    it('should call next() in no-op middleware', (done) => {
      const middleware = xrayMiddleware()[0];
      const req = {} as any;
      const res = {} as any;
      const next = jest.fn(() => done());

      (middleware as any)(req, res, next);
      expect(next).toHaveBeenCalled();
    });
  });

  describe('captureError', () => {
    it('should not throw when X-Ray is disabled', () => {
      const error = new Error('Test error');
      const req = { method: 'GET', url: '/test' } as any;

      expect(() => captureError(error, req)).not.toThrow();
    });

    it('should not throw when called without request', () => {
      const error = new Error('Test error');

      expect(() => captureError(error)).not.toThrow();
    });
  });

  describe('captureDatabase', () => {
    it('should execute operation when X-Ray is disabled', async () => {
      const mockOperation = jest.fn().mockResolvedValue('result');
      
      const result = await captureDatabase('test-operation', mockOperation);
      
      expect(mockOperation).toHaveBeenCalled();
      expect(result).toBe('result');
    });

    it('should propagate errors from operation', async () => {
      const error = new Error('Database error');
      const mockOperation = jest.fn().mockRejectedValue(error);
      
      await expect(captureDatabase('test-operation', mockOperation)).rejects.toThrow('Database error');
      expect(mockOperation).toHaveBeenCalled();
    });
  });

  describe('captureExternalCall', () => {
    it('should execute operation when X-Ray is disabled', async () => {
      const mockOperation = jest.fn().mockResolvedValue('api-result');
      
      const result = await captureExternalCall('test-api-call', mockOperation);
      
      expect(mockOperation).toHaveBeenCalled();
      expect(result).toBe('api-result');
    });

    it('should propagate errors from external call', async () => {
      const error = new Error('API error');
      const mockOperation = jest.fn().mockRejectedValue(error);
      
      await expect(captureExternalCall('test-api-call', mockOperation)).rejects.toThrow('API error');
      expect(mockOperation).toHaveBeenCalled();
    });
  });

  describe('X-Ray Disabled Mode', () => {
    it('should have X-Ray disabled in test environment', () => {
      expect(isXRayEnabled).toBe(false);
    });

    it('should handle all X-Ray operations gracefully when disabled', async () => {
      // Test middleware
      const middleware = xrayMiddleware();
      expect(middleware).toHaveLength(1);

      // Test error capture
      expect(() => captureError(new Error('test'))).not.toThrow();

      // Test database capture
      const dbResult = await captureDatabase('test', () => Promise.resolve('db-result'));
      expect(dbResult).toBe('db-result');

      // Test external call capture
      const apiResult = await captureExternalCall('test', () => Promise.resolve('api-result'));
      expect(apiResult).toBe('api-result');
    });
  });
});
