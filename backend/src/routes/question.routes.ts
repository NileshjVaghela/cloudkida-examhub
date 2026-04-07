import { Router, Request, Response } from 'express';
import { questionService } from '../services/QuestionService';
import { aiGeneratorService } from '../services/AIGeneratorService';
import { authenticate, requireAdmin } from '../middleware';
import { validate } from '../middleware/validate';
import { createQuestionSchema, updateQuestionSchema, generateQuestionsSchema } from '../validators/question.validator';

const router = Router();

// GET /api/v1/exams/:examId/questions - List questions for exam
router.get('/exams/:examId/questions', authenticate, async (req: Request, res: Response) => {
  try {
    const { examId } = req.params;
    const questions = await questionService.getQuestionsByExamId(examId);
    res.json({ questions });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// GET /api/v1/questions/:id - Get question details (admin only)
router.get('/questions/:id', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const question = await questionService.getQuestionById(id);
    res.json({ question });
  } catch (error) {
    if (error instanceof Error && error.message === 'Question not found') {
      res.status(404).json({ error: 'Question not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/v1/exams/:examId/questions - Create question (admin only)
router.post('/exams/:examId/questions', authenticate, requireAdmin, validate(createQuestionSchema), async (req: Request, res: Response) => {
  try {
    const { examId } = req.params;
    const { questionText, options, correctAnswerIndex, correctAnswerIndices, marks } = req.body;
    
    const question = await questionService.createQuestion({
      examId,
      questionText,
      options,
      correctAnswerIndex,
      correctAnswerIndices,
      marks
    });
    
    res.status(201).json({ question });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Exam not found') {
        res.status(404).json({ error: 'Exam not found' });
      } else if (error.message.includes('must have exactly 4 options') || 
                 error.message.includes('Correct answer index') ||
                 error.message.includes('Question marks') ||
                 error.message.includes('Question text is required') ||
                 error.message.includes('All options must be non-empty')) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// PUT /api/v1/questions/:id - Update question (admin only)
router.put('/questions/:id', authenticate, requireAdmin, validate(updateQuestionSchema), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const question = await questionService.updateQuestion(id, updates);
    res.json({ question });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Question not found') {
        res.status(404).json({ error: 'Question not found' });
      } else if (error.message.includes('must have exactly 4 options') || 
                 error.message.includes('Correct answer index') ||
                 error.message.includes('Question marks') ||
                 error.message.includes('Question text is required') ||
                 error.message.includes('All options must be non-empty')) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// DELETE /api/v1/questions/:id - Delete question (admin only)
router.delete('/questions/:id', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await questionService.deleteQuestion(id);
    res.json({ message: 'Question deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Question not found') {
      res.status(404).json({ error: 'Question not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/v1/exams/:examId/questions/bulk - Bulk upload questions (admin only)
router.post('/exams/:examId/questions/bulk', authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { examId } = req.params;
    const { questions: bulkQuestions } = req.body;

    if (!Array.isArray(bulkQuestions) || bulkQuestions.length === 0) {
      res.status(400).json({ error: 'Questions array is required' });
      return;
    }

    if (bulkQuestions.length > 100) {
      res.status(400).json({ error: 'Maximum 100 questions per upload' });
      return;
    }

    const created = [];
    const errors = [];

    for (let i = 0; i < bulkQuestions.length; i++) {
      const q = bulkQuestions[i];
      try {
        // Validate required fields
        if (!q.questionText || !Array.isArray(q.options) || q.options.length !== 4) {
          errors.push({ row: i + 1, error: 'Invalid format: need questionText and 4 options' });
          continue;
        }
        const correctIndex = typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : parseInt(q.correctAnswerIndex);
        if (isNaN(correctIndex) || correctIndex < 0 || correctIndex > 3) {
          errors.push({ row: i + 1, error: 'correctAnswerIndex must be 0-3' });
          continue;
        }

        const question = await questionService.createQuestion({
          examId,
          questionText: q.questionText.trim(),
          options: q.options.map((o: string) => o.trim()),
          correctAnswerIndex: correctIndex,
          marks: q.marks || 5,
        });
        created.push(question);
      } catch (err: any) {
        errors.push({ row: i + 1, error: err.message || 'Failed to create' });
      }
    }

    res.status(201).json({ created: created.length, errors, questions: created });
  } catch (error) {
    if (error instanceof Error && error.message === 'Exam not found') {
      res.status(404).json({ error: 'Exam not found' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// POST /api/v1/questions/generate-ai - Generate questions with AI (admin only)
router.post('/questions/generate-ai', authenticate, requireAdmin, validate(generateQuestionsSchema), async (req: Request, res: Response) => {
  try {
    const { examId, topic, count, difficulty } = req.body;
    
    // Fetch existing questions to avoid duplicates
    const existing = await questionService.getQuestionsByExamId(examId);
    const existingTexts = existing.map(q => q.questionText);

    // Generate questions using AI service
    const generatedQuestions = await aiGeneratorService.generateQuestions({
      topic,
      count,
      difficulty
    }, existingTexts);
    
    // Create questions in the database
    const questions = [];
    for (const generatedQuestion of generatedQuestions) {
      const question = await questionService.createQuestion({
        examId,
        ...generatedQuestion
      });
      questions.push(question);
    }
    
    res.status(201).json({ questions });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Exam not found') {
        res.status(404).json({ error: 'Exam not found' });
      } else if (error.message.includes('AI service') || error.message.includes('generation failed')) {
        res.status(503).json({ error: 'AI service unavailable' });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;
