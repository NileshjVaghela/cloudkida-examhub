import { attemptRepository, attemptAnswerRepository, examRepository } from '../repositories';
import { Attempt, SaveAnswersDTO, AttemptStatus } from '../models';

export class AttemptService {
  async startAttempt(userId: string, examId: string): Promise<Attempt> {
    const exam = await examRepository.findById(examId);
    if (!exam) {
      throw new Error('Exam not found');
    }

    // Resume existing active attempt instead of throwing error
    const active = await attemptRepository.getActiveAttempt(userId, examId);
    if (active) {
      return active;
    }

    return attemptRepository.create(userId, examId);
  }

  async getAttemptById(id: string): Promise<Attempt> {
    const attempt = await attemptRepository.findById(id);
    if (!attempt) {
      throw new Error('Attempt not found');
    }
    return attempt;
  }

  async getUserAttempts(userId: string, examId?: string): Promise<Attempt[]> {
    return attemptRepository.findByUserId(userId, { examId });
  }

  async getExamAttempts(examId: string): Promise<Attempt[]> {
    return attemptRepository.findByExamId(examId);
  }

  async saveAnswers(attemptId: string, answersData: SaveAnswersDTO): Promise<void> {
    const attempt = await attemptRepository.findById(attemptId);
    if (!attempt) {
      throw new Error('Attempt not found');
    }

    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new Error('Cannot save answers for a completed attempt');
    }

    for (const answer of answersData.answers) {
      const existing = await attemptAnswerRepository.findByAttemptAndQuestion(
        attemptId,
        answer.questionId
      );

      if (existing) {
        await attemptAnswerRepository.update(existing.id, answer.selectedAnswerIndices || [answer.selectedAnswerIndex!]);
      } else {
        await attemptAnswerRepository.create(
          attemptId,
          answer.questionId,
          answer.selectedAnswerIndices || [answer.selectedAnswerIndex!]
        );
      }
    }
  }

  async submitAttempt(attemptId: string): Promise<Attempt> {
    const attempt = await attemptRepository.findById(attemptId);
    if (!attempt) {
      throw new Error('Attempt not found');
    }

    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new Error('Attempt is already submitted');
    }

    return attemptRepository.update(attemptId, {
      submittedAt: new Date(),
      status: AttemptStatus.SUBMITTED,
    });
  }

  async hasActiveAttempt(userId: string, examId: string): Promise<boolean> {
    return attemptRepository.hasActiveAttempt(userId, examId);
  }
}

export const attemptService = new AttemptService();
