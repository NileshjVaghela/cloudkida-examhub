import { Response, NextFunction } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { generateToken } from '../../utils/jwt';
import { UserRole, AuthenticatedRequest } from '../../models';

describe('Authentication Middleware', () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    nextFunction = jest.fn();
  });

  describe('authenticate', () => {
    it('should authenticate valid token and attach user to request', () => {
      const token = generateToken('user-123', 'test@example.com', UserRole.USER);
      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.id).toBe('user-123');
      expect(mockRequest.user?.email).toBe('test@example.com');
      expect(mockRequest.user?.role).toBe(UserRole.USER);
      expect(nextFunction).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should return 401 if no authorization header', () => {
      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Authentication required',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 if authorization header is malformed', () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat',
      };

      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Authentication required',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 if token is invalid', () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid token',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 with specific message for expired token', (done) => {
      // Create a token that expires in 1 second
      const oldExpiresIn = process.env.JWT_EXPIRES_IN;
      process.env.JWT_EXPIRES_IN = '1s';
      
      const token = generateToken('user-123', 'test@example.com', UserRole.USER);
      
      // Restore original value
      if (oldExpiresIn) {
        process.env.JWT_EXPIRES_IN = oldExpiresIn;
      } else {
        delete process.env.JWT_EXPIRES_IN;
      }

      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      // Wait for token to expire
      setTimeout(() => {
        authenticate(
          mockRequest as AuthenticatedRequest,
          mockResponse as Response,
          nextFunction
        );

        expect(mockResponse.status).toHaveBeenCalledWith(401);
        expect(mockResponse.json).toHaveBeenCalledWith({
          error: 'Token has expired',
        });
        expect(nextFunction).not.toHaveBeenCalled();
        done();
      }, 1100);
    }, 2000);

    it('should authenticate admin user correctly', () => {
      const token = generateToken('admin-123', 'admin@example.com', UserRole.ADMIN);
      mockRequest.headers = {
        authorization: `Bearer ${token}`,
      };

      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.id).toBe('admin-123');
      expect(mockRequest.user?.role).toBe(UserRole.ADMIN);
      expect(nextFunction).toHaveBeenCalled();
    });

    it('should handle missing Bearer prefix', () => {
      const token = generateToken('user-123', 'test@example.com', UserRole.USER);
      mockRequest.headers = {
        authorization: token, // Missing "Bearer " prefix
      };

      authenticate(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Authentication required',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });
});
