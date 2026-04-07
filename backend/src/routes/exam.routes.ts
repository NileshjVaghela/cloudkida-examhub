import { Router, Request, Response } from 'express';
import { examService } from '../services';
import { authenticate, requireAdmin } from '../middleware';
import { validate } from '../middleware/validate';
import { createExamSchema, updateExamSchema } from '../validators/exam.validator';
import { UserRole } from '../models';

const router = Router();

router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user!.role === UserRole.ADMIN;
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const search = req.query.search as string;
    const status = req.query.status as any; // ExamStatus type

    if (isAdmin) {
      const result = await examService.getAllExams({ page, limit, search, status });
      res.json({
        exams: result.data,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      });
    } else {
      const exams = await examService.getPublishedExams();
      res.json({ exams });
    }
  } catch (error) {
    console.error('GET /exams error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const exam = await examService.getExamById(req.params.id);
    
    const isAdmin = req.user!.role === UserRole.ADMIN;
    if (!isAdmin && exam.status !== 'published') {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    
    res.json({ exam });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.post('/', authenticate, requireAdmin, validate(createExamSchema), async (req: Request, res: Response) => {
  try {
    const { title, description, durationMinutes, groupId } = req.body;
    const exam = await examService.createExam({ title, description, durationMinutes, groupId });
    res.status(201).json({ exam });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', authenticate, requireAdmin, validate(updateExamSchema), async (req: Request, res: Response) => {
  try {
    const updated = await examService.updateExam(req.params.id, req.body);
    res.json({ exam: updated });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    await examService.deleteExam(req.params.id);
    res.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.patch('/:id/publish', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const published = await examService.publishExam(req.params.id);
    res.json({ exam: published });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Exam not found') {
        res.status(404).json({ error: 'Exam not found' });
      } else if (error.message.includes('Cannot publish')) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.patch('/:id/unpublish', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const unpublished = await examService.unpublishExam(req.params.id);
    res.json({ exam: unpublished });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;
