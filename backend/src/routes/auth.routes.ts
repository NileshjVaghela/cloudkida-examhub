import { Router, Request, Response } from 'express';
import { authenticate, rateLimits, asyncHandler } from '../middleware';
import { userRepository } from '../repositories';
import { UserRole } from '../models';

const router = Router();

// Sync Cognito user to local DB (called after first login)
router.post('/sync', rateLimits.auth, authenticate, asyncHandler(async (req: Request, res: Response) => {
  const { id, email, role } = req.user!;

  let user = await userRepository.findById(id);
  if (!user) {
    user = await userRepository.createCognitoUser(id, email, role as UserRole);
  }

  res.json({ user: { id: user.id, email: user.email, role: user.role } });
}));

router.get('/me', authenticate, asyncHandler(async (req: Request, res: Response) => {
  const { id, email, role } = req.user!;

  let user = await userRepository.findById(id);
  if (!user) {
    user = await userRepository.createCognitoUser(id, email, role as UserRole);
  }

  res.json({ user: { id: user.id, email: user.email, role: user.role } });
}));

export default router;
