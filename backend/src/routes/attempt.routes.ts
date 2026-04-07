import { Router, Request, Response } from 'express';
import { attemptService } from '../services/AttemptService';
import { evaluationService } from '../services/EvaluationService';
import { attemptAnswerRepository } from '../repositories';
import { authenticate } from '../middleware';
import { validate } from '../middleware/validate';
import { saveAnswersSchema } from '../validators/attempt.validator';
import { UserRole } from '../models';

const router = Router();

// GET /api/v1/attempts/:id/answers - Get saved answers for an attempt
router.get('/attempts/:id/answers', authenticate, async (req: Request, res: Response) => {
  try {
    const attempt = await attemptService.getAttemptById(req.params.id);
    if (attempt.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const savedAnswers = await attemptAnswerRepository.findByAttemptId(req.params.id);
    const answers = savedAnswers.map(a => ({
      questionId: a.questionId,
      selectedAnswerIndex: a.selectedAnswerIndex,
    }));
    res.json({ answers });
  } catch (error) {
    if (error instanceof Error && error.message === 'Attempt not found') {
      res.status(404).json({ error: 'Attempt not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/v1/exams/:examId/attempts - Start exam attempt
router.post('/exams/:examId/attempts', authenticate, async (req: Request, res: Response) => {
  try {
    const { examId } = req.params;
    const userId = req.user!.id;
    
    const attempt = await attemptService.startAttempt(userId, examId);
    res.status(201).json({ attempt });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Exam not found') {
        res.status(404).json({ error: 'Exam not found' });
      } else if (error.message.includes('already has an active attempt')) {
        res.status(409).json({ error: 'User already has an active attempt for this exam' });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/attempts/:id - Get attempt details
router.get('/attempts/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const attempt = await attemptService.getAttemptById(id);
    
    // Check if user owns this attempt or is admin
    const isAdmin = req.user!.role === UserRole.ADMIN;
    const isOwner = attempt.userId === req.user!.id;
    
    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    res.json({ attempt });
  } catch (error) {
    if (error instanceof Error && error.message === 'Attempt not found') {
      res.status(404).json({ error: 'Attempt not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// PUT /api/v1/attempts/:id/answers - Save answers during attempt
router.put('/attempts/:id/answers', authenticate, validate(saveAnswersSchema), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const answersData = req.body;
    
    // Check if user owns this attempt
    const attempt = await attemptService.getAttemptById(id);
    if (attempt.userId !== req.user!.id) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    await attemptService.saveAnswers(id, answersData);
    res.json({ message: 'Answers saved successfully' });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Attempt not found') {
        res.status(404).json({ error: 'Attempt not found' });
      } else if (error.message.includes('Cannot save answers for a completed attempt')) {
        res.status(400).json({ error: 'Cannot save answers for a completed attempt' });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/v1/attempts/:id/submit - Submit attempt
router.post('/attempts/:id/submit', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check if user owns this attempt
    const attempt = await attemptService.getAttemptById(id);
    if (attempt.userId !== req.user!.id) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    const submittedAttempt = await attemptService.submitAttempt(id);
    res.json({ attempt: submittedAttempt });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Attempt not found') {
        res.status(404).json({ error: 'Attempt not found' });
      } else if (error.message.includes('already submitted')) {
        res.status(400).json({ error: 'Attempt is already submitted' });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/attempts/:id/results - Get attempt results
router.get('/attempts/:id/results', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check if user owns this attempt or is admin
    const attempt = await attemptService.getAttemptById(id);
    const isAdmin = req.user!.role === UserRole.ADMIN;
    const isOwner = attempt.userId === req.user!.id;
    
    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    // Only allow results for submitted attempts
    if (attempt.status !== 'submitted') {
      res.status(400).json({ error: 'Results not available for incomplete attempts' });
      return;
    }
    
    const results = await evaluationService.evaluateAttempt(id);
    res.json({ results });
  } catch (error) {
    if (error instanceof Error && error.message === 'Attempt not found') {
      res.status(404).json({ error: 'Attempt not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/users/:userId/attempts - Get user's attempt history
router.get('/users/:userId/attempts', authenticate, async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { examId } = req.query;
    
    // Check if user is requesting their own attempts or is admin
    const isAdmin = req.user!.role === UserRole.ADMIN;
    const isOwnAttempts = userId === req.user!.id;
    
    if (!isAdmin && !isOwnAttempts) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    const attempts = await attemptService.getUserAttempts(userId, examId as string);
    res.json({ attempts });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
