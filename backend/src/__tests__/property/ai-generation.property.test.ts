import * as fc from 'fast-check';
import { AIGeneratorService } from '../../services/AIGeneratorService';

describe('AI Generation Property Tests', () => {
  let aiService: AIGeneratorService;

  beforeAll(() => {
    process.env.AI_GENERATION_ENABLED = 'true';
    process.env.OPENAI_API_KEY = 'test-key';
    aiService = new AIGeneratorService();
  });

  describe('Property 20: AI-generated questions meet format requirements', () => {
    it('should generate questions with valid structure for any valid input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          fc.integer({ min: 1, max: 10 }),
          fc.constantFrom('easy' as const, 'medium' as const, 'hard' as const),
          async (topic, count, difficulty) => {
            const mockCall = jest.spyOn(aiService as any, 'callOpenAI').mockResolvedValue(
              JSON.stringify([{
                questionText: `Question about ${topic}?`,
                options: ['Option A', 'Option B', 'Option C', 'Option D'],
                correctAnswerIndex: 0,
                marks: 1
              }])
            );

            const questions = await aiService.generateQuestions({ topic, count, difficulty });

            expect(questions).toHaveLength(1);
            expect(questions[0].questionText).toBeTruthy();
            expect(questions[0].options).toHaveLength(4);
            expect(questions[0].correctAnswerIndex).toBeGreaterThanOrEqual(0);
            expect(questions[0].correctAnswerIndex).toBeLessThan(4);
            expect(questions[0].marks).toBeGreaterThan(0);

            mockCall.mockRestore();
          }
        ),
        { numRuns: 10 }
      );
    });
  });

  describe('Property 21: AI-generated questions have consistent structure', () => {
    it('should maintain consistent structure across multiple generations', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          fc.integer({ min: 2, max: 5 }),
          async (topic, count) => {
            const mockQuestions = Array.from({ length: count }, (_, i) => ({
              questionText: `Question ${i + 1}?`,
              options: ['A', 'B', 'C', 'D'],
              correctAnswerIndex: i % 4,
              marks: 1
            }));

            const mockCall = jest.spyOn(aiService as any, 'callOpenAI').mockResolvedValue(
              JSON.stringify(mockQuestions)
            );

            const questions = await aiService.generateQuestions({ topic, count, difficulty: 'medium' });

            expect(questions).toHaveLength(count);
            
            questions.forEach((q, idx) => {
              expect(q.questionText).toBe(`Question ${idx + 1}?`);
              expect(q.options).toEqual(['A', 'B', 'C', 'D']);
              expect(q.correctAnswerIndex).toBe(idx % 4);
              expect(q.marks).toBe(1);
            });

            mockCall.mockRestore();
          }
        ),
        { numRuns: 10 }
      );
    });
  });
});
