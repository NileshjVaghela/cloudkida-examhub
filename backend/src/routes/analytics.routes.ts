import { Router, Request, Response } from 'express';
import { analyticsService } from '../services/AnalyticsService';
import { authenticate, requireAdmin } from '../middleware';

const router = Router();

// GET /api/v1/admin/dashboard/stats - Dashboard statistics
router.get('/admin/dashboard/stats', authenticate, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const stats = await analyticsService.getDashboardStats();
    res.json({ stats });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/admin/exams/:id/analytics - Exam analytics
router.get('/admin/exams/:id/analytics', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const analytics = await analyticsService.getExamAnalytics(id);
    res.json({ analytics });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/admin/analytics/users - All users analytics
router.get('/admin/analytics/users', authenticate, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const users = await analyticsService.getUserAnalytics();
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/admin/analytics/users/:id - Single user detail
router.get('/admin/analytics/users/:id', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const data = await analyticsService.getUserDetail(req.params.id);
    res.json(data);
  } catch (error) {
    if (error instanceof Error && error.message === 'User not found') {
      res.status(404).json({ error: 'User not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/admin/analytics/scores - Score distribution
router.get('/admin/analytics/scores', authenticate, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const distribution = await analyticsService.getScoreDistribution();
    res.json({ distribution });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/admin/analytics/exams - Exam leaderboard
router.get('/admin/analytics/exams', authenticate, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const exams = await analyticsService.getExamLeaderboard();
    res.json({ exams });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
