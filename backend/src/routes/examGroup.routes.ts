import { Router, Request, Response } from 'express';
import { examGroupRepository } from '../repositories';
import { authenticate, requireAdmin } from '../middleware';
import { validate } from '../middleware/validate';
import { createExamGroupSchema, updateExamGroupSchema } from '../validators/examGroup.validator';

const router = Router();

// GET /api/v1/exam-groups - List all groups (tree structure)
router.get('/', authenticate, async (_req: Request, res: Response) => {
  try {
    const groups = await examGroupRepository.findTree();
    res.json({ groups });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/exam-groups/flat - List all groups (flat)
router.get('/flat', authenticate, async (_req: Request, res: Response) => {
  try {
    const groups = await examGroupRepository.findAll();
    res.json({ groups });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/exam-groups/:id
router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const group = await examGroupRepository.findById(req.params.id);
    if (!group) { res.status(404).json({ error: 'Group not found' }); return; }
    res.json({ group });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/v1/exam-groups (admin)
router.post('/', authenticate, requireAdmin, validate(createExamGroupSchema), async (req: Request, res: Response) => {
  try {
    const group = await examGroupRepository.create(req.body);
    res.status(201).json({ group });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/v1/exam-groups/:id (admin)
router.put('/:id', authenticate, requireAdmin, validate(updateExamGroupSchema), async (req: Request, res: Response) => {
  try {
    const group = await examGroupRepository.update(req.params.id, req.body);
    if (!group) { res.status(404).json({ error: 'Group not found' }); return; }
    res.json({ group });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/v1/exam-groups/:id (admin)
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const deleted = await examGroupRepository.delete(req.params.id);
    if (!deleted) { res.status(404).json({ error: 'Group not found' }); return; }
    res.json({ message: 'Group deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
