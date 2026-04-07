'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Button, LoadingSpinner, Alert, Modal } from '@/components/ui';
import { Timer } from '@/components/Timer';
import { examService } from '@/services/examService';
import { attemptService } from '@/services/attemptService';
import { Exam, Question, AttemptAnswer } from '@/types/api';

export default function ExamAttemptPage() {
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitModal, setSubmitModal] = useState(false);
  const [startedAt, setStartedAt] = useState<string | undefined>();
  const [reviewSet, setReviewSet] = useState<Set<string>>(new Set());
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;
  const attemptId = params.attemptId as string;

  useEffect(() => {
    if (examId && attemptId) {
      fetchData();
    }
  }, [examId, attemptId]);

  const fetchData = async () => {
    try {
      const [examData, questionsData, savedAnswers] = await Promise.all([
        examService.getExamById(examId),
        attemptService.getAttemptQuestions(examId),
        attemptService.getSavedAnswers(attemptId).catch(() => []),
      ]);
      setExam(examData);
      setQuestions(questionsData);

      // Restore startedAt from the attempt
      try {
        const meData = await (await import('@/services/apiClient')).apiClient.get<{ attempt: { startedAt: string } }>(`/attempts/${attemptId}`);
        setStartedAt(meData.attempt.startedAt);
      } catch {}

      // Build answers: merge saved answers with full question list
      const savedMap = new Map(savedAnswers.map(a => [a.questionId, a.selectedAnswerIndices || (a.selectedAnswerIndex !== undefined ? [a.selectedAnswerIndex] : [])]));
      const initialAnswers = questionsData.map(q => {
        const saved = savedMap.get(q.id) || [];
        return {
          questionId: q.id,
          selectedAnswerIndex: saved.length > 0 ? saved[0] : -1,
          selectedAnswerIndices: saved,
        };
      });
      setAnswers(initialAnswers);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load exam');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerSelect = useCallback(async (questionId: string, answerIndex: number) => {
    const question = questions.find(q => q.id === questionId);
    const isMulti = question?.correctAnswerIndices && question.correctAnswerIndices.length > 1;

    const newAnswers = answers.map(answer => {
      if (answer.questionId !== questionId) return answer;
      if (isMulti) {
        // Toggle checkbox
        const current = answer.selectedAnswerIndices || ((answer.selectedAnswerIndex ?? -1) >= 0 ? [answer.selectedAnswerIndex!] : []);
        const updated = current.includes(answerIndex)
          ? current.filter(i => i !== answerIndex)
          : [...current, answerIndex];
        return { ...answer, selectedAnswerIndex: updated[0] ?? -1, selectedAnswerIndices: updated };
      }
      return { ...answer, selectedAnswerIndex: answerIndex, selectedAnswerIndices: [answerIndex] };
    });
    setAnswers(newAnswers);

    try {
      const answeredOnly = newAnswers.filter(a => (a.selectedAnswerIndices && a.selectedAnswerIndices.length > 0) || (a.selectedAnswerIndex ?? -1) >= 0);
      if (answeredOnly.length > 0) {
        await attemptService.saveAnswers(attemptId, answeredOnly);
      }
    } catch (err) {
      console.error('Failed to save answer:', err);
    }
  }, [answers, attemptId, questions]);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await attemptService.submitAttempt(attemptId);
      router.push(`/attempts/${attemptId}/results`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to submit exam');
      setSubmitting(false);
    }
  };

  const handleTimeUp = useCallback(() => {
    handleSubmit();
  }, []);

  const nextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const previousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const goToQuestion = (index: number) => {
    setCurrentQuestionIndex(index);
  };

  const getAnsweredCount = () => {
    return answers.filter(a => (a.selectedAnswerIndices && a.selectedAnswerIndices.length > 0) || (a.selectedAnswerIndex ?? -1) >= 0).length;
  };

  const toggleReview = (questionId: string) => {
    setReviewSet(prev => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !exam || !questions.length) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <Alert type="error" message={error || 'Exam not found'} />
        </div>
      </ProtectedRoute>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const currentAnswer = answers.find(a => a.questionId === currentQuestion.id);

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white shadow-sm border-b sticky top-0 z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">{exam.title}</h1>
                <p className="text-sm text-gray-500">
                  Question {currentQuestionIndex + 1} of {questions.length}
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-sm text-gray-600">
                  Answered: {getAnsweredCount()}/{questions.length}
                </div>
                {reviewSet.size > 0 && (
                  <div className="text-sm text-orange-600 font-medium">
                    📌 Review: {reviewSet.size}
                  </div>
                )}
                <Timer
                  duration={exam.durationMinutes || exam.duration}
                  startedAt={startedAt}
                  onTimeUp={handleTimeUp}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Question Navigation */}
            <div className="lg:col-span-1">
              <div className="bg-white p-4 rounded-lg shadow sticky top-24">
                <h3 className="text-sm font-medium text-gray-900 mb-3">Questions</h3>
                <div className="grid grid-cols-5 lg:grid-cols-4 gap-2">
                  {questions.map((q, index) => {
                    const isAnswered = (answers[index]?.selectedAnswerIndices && answers[index].selectedAnswerIndices!.length > 0) || (answers[index]?.selectedAnswerIndex ?? -1) >= 0;
                    const isCurrent = index === currentQuestionIndex;
                    const isReview = reviewSet.has(q.id);
                    return (
                      <button
                        key={index}
                        onClick={() => goToQuestion(index)}
                        className={`
                          w-8 h-8 text-xs font-medium rounded border-2 transition-colors
                          ${isCurrent 
                            ? 'border-blue-500 bg-blue-500 text-white' 
                            : isReview
                            ? 'border-orange-500 bg-orange-500 text-white'
                            : isAnswered
                            ? 'border-green-500 bg-green-500 text-white'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                          }
                        `}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-blue-500 rounded mr-2"></div>
                    <span>Current</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-green-500 rounded mr-2"></div>
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-orange-500 rounded mr-2"></div>
                    <span>Marked for Review</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-gray-300 rounded mr-2"></div>
                    <span>Not Answered</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Question Content */}
            <div className="lg:col-span-3">
              <div className="bg-white p-6 rounded-lg shadow">
                {error && <Alert type="error" message={error} onClose={() => setError('')} />}
                
                <div className="mb-6">
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-lg font-medium text-gray-900">
                      Question {currentQuestionIndex + 1}
                    </h2>
                    <span className="text-sm text-gray-500">
                      {currentQuestion.marks} marks
                    </span>
                  </div>
                  <p className="text-gray-900 text-base leading-relaxed">
                    {currentQuestion.questionText}
                  </p>
                </div>

                {/* Answer Options */}
                <div className="space-y-3 mb-8">
                  {(() => {
                    const isMulti = currentQuestion.correctAnswerIndices && currentQuestion.correctAnswerIndices.length > 1;
                    const selectedIndices = currentAnswer?.selectedAnswerIndices || (currentAnswer?.selectedAnswerIndex !== undefined && currentAnswer.selectedAnswerIndex >= 0 ? [currentAnswer.selectedAnswerIndex] : []);
                    return (
                      <>
                        {isMulti && (
                          <p className="text-sm text-blue-600 font-medium mb-2">Select all that apply</p>
                        )}
                        {currentQuestion.options.map((option, index) => {
                          const isSelected = selectedIndices.includes(index);
                          return (
                            <label
                              key={index}
                              className={`
                                flex items-center p-4 border-2 rounded-lg cursor-pointer transition-colors
                                ${isSelected
                                  ? 'border-blue-500 bg-blue-50'
                                  : 'border-gray-200 hover:border-gray-300'
                                }
                              `}
                            >
                              <input
                                type={isMulti ? 'checkbox' : 'radio'}
                                name={`question-${currentQuestion.id}`}
                                value={index}
                                checked={isSelected}
                                onChange={() => handleAnswerSelect(currentQuestion.id, index)}
                                className="sr-only"
                              />
                              <div className={`
                                w-5 h-5 ${isMulti ? 'rounded' : 'rounded-full'} border-2 mr-3 flex items-center justify-center
                                ${isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'}
                              `}>
                                {isSelected && (
                                  isMulti
                                    ? <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    : <div className="w-2 h-2 bg-white rounded-full"></div>
                                )}
                              </div>
                              <span className="font-medium text-gray-700 mr-3">
                                {String.fromCharCode(65 + index)}.
                              </span>
                              <span className="text-gray-900">{option}</span>
                            </label>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>

                {/* Navigation Buttons */}
                <div className="flex justify-between items-center">
                  <Button
                    variant="secondary"
                    onClick={previousQuestion}
                    disabled={currentQuestionIndex === 0}
                  >
                    Previous
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => toggleReview(currentQuestion.id)}
                    className={reviewSet.has(currentQuestion.id) ? 'border-orange-500 text-orange-600' : ''}
                  >
                    {reviewSet.has(currentQuestion.id) ? '📌 Marked for Review' : '📌 Mark for Review'}
                  </Button>

                  <div className="flex space-x-3">
                    {currentQuestionIndex < questions.length - 1 && (
                      <Button
                        onClick={nextQuestion}
                        className="px-6"
                      >
                        Next
                      </Button>
                    )}
                    <Button
                      variant={currentQuestionIndex === questions.length - 1 ? 'primary' : 'secondary'}
                      onClick={() => setSubmitModal(true)}
                      className="px-6"
                    >
                      Submit Exam
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Confirmation Modal */}
        <Modal
          isOpen={submitModal}
          onClose={() => setSubmitModal(false)}
          title="Submit Exam"
        >
          <div className="space-y-4">
            <p>Are you sure you want to submit your exam?</p>
            <div className="text-sm text-gray-600">
              <p>Answered: {getAnsweredCount()} out of {questions.length} questions</p>
              {reviewSet.size > 0 && (
                <p className="text-orange-600 mt-1">
                  ⚠ {reviewSet.size} question{reviewSet.size > 1 ? 's' : ''} marked for review
                </p>
              )}
              <p className="text-red-600 mt-2">
                Once submitted, you cannot modify your answers.
              </p>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="secondary"
                onClick={() => setSubmitModal(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                loading={submitting}
              >
                Submit Exam
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </ProtectedRoute>
  );
}
