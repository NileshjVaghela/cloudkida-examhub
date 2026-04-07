import { questionRepository, examRepository } from '../repositories';
import { Question, CreateQuestionDTO, UpdateQuestionDTO } from '../models';

export class QuestionService {
  async createQuestion(questionData: CreateQuestionDTO): Promise<Question> {
    await this.validateExamExists(questionData.examId);
    this.validateQuestionData(questionData);
    return questionRepository.create(questionData);
  }

  async getQuestionById(id: string): Promise<Question> {
    const question = await questionRepository.findById(id);
    if (!question) {
      throw new Error('Question not found');
    }
    return question;
  }

  async getQuestionsByExamId(examId: string): Promise<Question[]> {
    await this.validateExamExists(examId);
    return questionRepository.findByExamId(examId);
  }

  async updateQuestion(id: string, updates: UpdateQuestionDTO): Promise<Question> {
    const question = await questionRepository.findById(id);
    if (!question) {
      throw new Error('Question not found');
    }

    this.validateQuestionData({
      examId: question.examId,
      questionText: updates.questionText || question.questionText,
      options: updates.options || question.options as [string, string, string, string],
      correctAnswerIndex: updates.correctAnswerIndex !== undefined ? updates.correctAnswerIndex : question.correctAnswerIndex,
      marks: updates.marks !== undefined ? updates.marks : question.marks,
    });

    return questionRepository.update(id, updates);
  }

  async deleteQuestion(id: string): Promise<boolean> {
    const question = await questionRepository.findById(id);
    if (!question) {
      throw new Error('Question not found');
    }
    return questionRepository.delete(id);
  }

  private async validateExamExists(examId: string): Promise<void> {
    const exam = await examRepository.findById(examId);
    if (!exam) {
      throw new Error('Exam not found');
    }
  }

  private validateQuestionData(data: CreateQuestionDTO): void {
    if (!data.questionText || data.questionText.trim().length === 0) {
      throw new Error('Question text is required');
    }

    if (!data.options || data.options.length !== 4) {
      throw new Error('Question must have exactly 4 options');
    }

    for (const option of data.options) {
      if (!option || option.trim().length === 0) {
        throw new Error('All options must be non-empty');
      }
    }

    const indices = data.correctAnswerIndices || (data.correctAnswerIndex !== undefined ? [data.correctAnswerIndex] : []);
    if (indices.length === 0) {
      throw new Error('Correct answer index is required');
    }

    for (const idx of indices) {
      if (idx < 0 || idx > 3 || !Number.isInteger(idx)) {
        throw new Error('Correct answer index must be an integer between 0 and 3');
      }
    }

    if (data.marks <= 0) {
      throw new Error('Question marks must be positive');
    }

    if (!Number.isInteger(data.marks)) {
      throw new Error('Question marks must be an integer');
    }
  }
}

export const questionService = new QuestionService();
