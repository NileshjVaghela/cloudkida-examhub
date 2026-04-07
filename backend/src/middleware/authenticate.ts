import { Request, Response, NextFunction } from 'express';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { getCognitoConfig } from '../config/cognito.config';
import { CustomError } from './errorHandler';

const config = getCognitoConfig();

const verifier = CognitoJwtVerifier.create({
  userPoolId: config.userPoolId,
  tokenUse: 'id',
  clientId: config.clientId,
});

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new CustomError('Access token is required', 401);
    }

    const token = authHeader.split(' ')[1];
    const payload = await verifier.verify(token);

    const groups: string[] = (payload['cognito:groups'] as string[]) || [];
    const role = groups.includes('admin') ? 'admin' : 'user';

    req.user = {
      id: payload.sub,
      email: payload.email as string,
      role: role as any,
    };

    next();
  } catch (error) {
    if (error instanceof CustomError) {
      next(error);
    } else {
      next(new CustomError('Invalid or expired token', 401));
    }
  }
}
