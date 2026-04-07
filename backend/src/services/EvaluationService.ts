import { attemptRepository, attemptAnswerRepository, questionRepository, examRepository } from '../repositories';
import { EvaluationResult, QuestionResult } from '../models';

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

export class EvaluationService {
  async evaluateAttempt(attemptId: string): Promise<EvaluationResult> {
    const attempt = await attemptRepository.findById(attemptId);
    if (!attempt) throw new Error('Attempt not found');

    const exam = await examRepository.findById(attempt.examId);
    if (!exam) throw new Error('Exam not found');

    const questions = await questionRepository.findByExamId(attempt.examId);
    const answers = await attemptAnswerRepository.findByAttemptId(attemptId);

    const questionResults: QuestionResult[] = [];
    let totalScore = 0;
    const maxScore = exam.maxMarks;

    for (const question of questions) {
      const answer = answers.find(a => a.questionId === question.id);
      const selectedIndices = answer?.selectedAnswerIndices || [];
      const correctIndices = question.correctAnswerIndices;
      const isCorrect = selectedIndices.length > 0 && arraysEqual(selectedIndices, correctIndices);
      const marksObtained = isCorrect ? question.marks : 0;

      if (isCorrect) totalScore += marksObtained;

      questionResults.push({
        questionId: question.id,
        questionText: question.questionText,
        selectedAnswer: selectedIndices.length > 0 ? question.options[selectedIndices[0]] : null,
        selectedAnswers: selectedIndices.map(i => question.options[i]),
        correctAnswer: question.options[correctIndices[0]],
        correctAnswers: correctIndices.map(i => question.options[i]),
        isCorrect,
        marksObtained,
        marksAvailable: question.marks,
      });

      if (answer) {
        await attemptAnswerRepository.updateEvaluation(answer.id, isCorrect, marksObtained);
      }
    }

    const percentage = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
    await attemptRepository.update(attemptId, { totalScore, percentage });

    return {
      attemptId, totalScore, maxScore, percentage,
      passStatus: percentage >= 50 ? 'pass' : 'fail',
      questionResults,
    };
  }
}

export const evaluationService = new EvaluationService();
