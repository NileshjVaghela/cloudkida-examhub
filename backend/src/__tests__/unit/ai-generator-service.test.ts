import { AIGeneratorService } from '../../services/AIGeneratorService';

describe('AIGeneratorService', () => {
  let service: AIGeneratorService;

  beforeEach(() => {
    service = new AIGeneratorService();
  });

  describe('generateQuestions', () => {
    it('should throw error if AI generation is not enabled', async () => {
      const originalEnabled = process.env.AI_GENERATION_ENABLED;
      delete process.env.AI_GENERATION_ENABLED;

      await expect(
        service.generateQuestions({
          topic: 'JavaScript',
          count: 5,
          difficulty: 'medium',
        })
      ).rejects.toThrow('AI generation is not enabled');

      if (originalEnabled) {
        process.env.AI_GENERATION_ENABLED = originalEnabled;
      }
    });

    it('should throw error if API key is not configured', async () => {
      const originalEnabled = process.env.AI_GENERATION_ENABLED;
      const originalKey = process.env.OPENAI_API_KEY;
      
      process.env.AI_GENERATION_ENABLED = 'true';
      delete process.env.OPENAI_API_KEY;

      const newService = new AIGeneratorService();

      await expect(
        newService.generateQuestions({
          topic: 'JavaScript',
          count: 5,
          difficulty: 'medium',
        })
      ).rejects.toThrow('OpenAI API key is not configured');

      if (originalEnabled) {
        process.env.AI_GENERATION_ENABLED = originalEnabled;
      } else {
        delete process.env.AI_GENERATION_ENABLED;
      }

      if (originalKey) {
        process.env.OPENAI_API_KEY = originalKey;
      }
    });

    it('should validate topic is required', async () => {
      process.env.AI_GENERATION_ENABLED = 'true';
      process.env.OPENAI_API_KEY = 'test-key';

      const newService = new AIGeneratorService();

      await expect(
        newService.generateQuestions({
          topic: '',
          count: 5,
          difficulty: 'medium',
        })
      ).rejects.toThrow('Topic is required');
    });

    it('should validate count is between 1 and 10', async () => {
      process.env.AI_GENERATION_ENABLED = 'true';
      process.env.OPENAI_API_KEY = 'test-key';

      const newService = new AIGeneratorService();

      await expect(
        newService.generateQuestions({
          topic: 'JavaScript',
          count: 0,
          difficulty: 'medium',
        })
      ).rejects.toThrow('Count must be between 1 and 10');

      await expect(
        newService.generateQuestions({
          topic: 'JavaScript',
          count: 11,
          difficulty: 'medium',
        })
      ).rejects.toThrow('Count must be between 1 and 10');
    });

    it('should validate difficulty is valid', async () => {
      process.env.AI_GENERATION_ENABLED = 'true';
      process.env.OPENAI_API_KEY = 'test-key';

      const newService = new AIGeneratorService();

      await expect(
        newService.generateQuestions({
          topic: 'JavaScript',
          count: 5,
          difficulty: 'invalid' as any,
        })
      ).rejects.toThrow('Difficulty must be easy, medium, or hard');
    });
  });

  describe('validation', () => {
    it('should validate question has text', () => {
      const invalidQuestion = {
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 0,
        marks: 5,
      };

      expect(() => {
        (service as any).validateQuestion(invalidQuestion);
      }).toThrow('Invalid question text');
    });

    it('should validate question has exactly 4 options', () => {
      const invalidQuestion = {
        questionText: 'Test?',
        options: ['A', 'B', 'C'],
        correctAnswerIndex: 0,
        marks: 5,
      };

      expect(() => {
        (service as any).validateQuestion(invalidQuestion);
      }).toThrow('Question must have exactly 4 options');
    });

    it('should validate correct answer index is between 0 and 3', () => {
      const invalidQuestion = {
        questionText: 'Test?',
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 4,
        marks: 5,
      };

      expect(() => {
        (service as any).validateQuestion(invalidQuestion);
      }).toThrow('Correct answer index must be between 0 and 3');
    });

    it('should validate marks is positive', () => {
      const invalidQuestion = {
        questionText: 'Test?',
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 0,
        marks: 0,
      };

      expect(() => {
        (service as any).validateQuestion(invalidQuestion);
      }).toThrow('Marks must be a positive number');
    });

    it('should validate all options are non-empty', () => {
      const invalidQuestion = {
        questionText: 'Test?',
        options: ['A', '', 'C', 'D'],
        correctAnswerIndex: 0,
        marks: 5,
      };

      expect(() => {
        (service as any).validateQuestion(invalidQuestion);
      }).toThrow('All options must be non-empty strings');
    });

    it('should accept valid question', () => {
      const validQuestion = {
        questionText: 'What is 2+2?',
        options: ['3', '4', '5', '6'],
        correctAnswerIndex: 1,
        marks: 5,
      };

      const result = (service as any).validateQuestion(validQuestion);

      expect(result.questionText).toBe('What is 2+2?');
      expect(result.options).toEqual(['3', '4', '5', '6']);
      expect(result.correctAnswerIndex).toBe(1);
      expect(result.marks).toBe(5);
    });
  });
});
