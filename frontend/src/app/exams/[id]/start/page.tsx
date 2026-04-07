'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert } from '@/components/ui';
import { examService } from '@/services/examService';
import { userService } from '@/services/userService';
import { Exam } from '@/types/api';

export default function ExamStartPage() {
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;

  useEffect(() => {
    if (examId) {
      fetchExam();
    }
  }, [examId]);

  const [questionCount, setQuestionCount] = useState(0);

  const fetchExam = async () => {
    try {
      const [data, questions] = await Promise.all([
        examService.getExamById(examId),
        (await import('@/services/questionService')).questionService.getQuestionsByExamId(examId),
      ]);
      setExam(data);
      setQuestionCount(questions.length);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load exam');
    } finally {
      setLoading(false);
    }
  };

  const handleStartExam = async () => {
    if (!exam) return;
    
    setStarting(true);
    try {
      // startExam returns existing active attempt if one exists (resume)
      const attempt = await userService.startExam(exam.id);
      router.push(`/exams/${exam.id}/attempt/${attempt.id}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to start exam');
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <MainLayout>
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        </MainLayout>
      </ProtectedRoute>
    );
  }

  if (error || !exam) {
    return (
      <ProtectedRoute>
        <MainLayout>
          <Alert type="error" message={error || 'Exam not found'} />
        </MainLayout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{exam.title}</h1>
            <p className="text-gray-600">{exam.description}</p>
          </div>

          {error && <Alert type="error" message={error} />}

          {/* Exam Details */}
          <div className="bg-white p-8 rounded-lg shadow">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Exam Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">{exam.durationMinutes || exam.duration}</div>
                <div className="text-sm text-gray-600">Minutes</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">{exam.maxMarks || exam.totalMarks}</div>
                <div className="text-sm text-gray-600">Total Marks</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{questionCount}</div>
                <div className="text-sm text-gray-600">Questions</div>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-8">
              <h3 className="text-lg font-semibold text-yellow-800 mb-4">Instructions</h3>
              <ul className="space-y-2 text-yellow-700">
                <li className="flex items-start">
                  <span className="text-yellow-600 mr-2">•</span>
                  Read each question carefully before selecting your answer
                </li>
                <li className="flex items-start">
                  <span className="text-yellow-600 mr-2">•</span>
                  You can navigate between questions and change your answers before submission
                </li>
                <li className="flex items-start">
                  <span className="text-yellow-600 mr-2">•</span>
                  The exam will auto-submit when the timer reaches zero
                </li>
                <li className="flex items-start">
                  <span className="text-yellow-600 mr-2">•</span>
                  Make sure you have a stable internet connection
                </li>
                <li className="flex items-start">
                  <span className="text-yellow-600 mr-2">•</span>
                  Once submitted, you cannot modify your answers
                </li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-center space-x-4">
              <Button
                variant="secondary"
                onClick={() => router.push('/dashboard')}
                disabled={starting}
              >
                Back to Dashboard
              </Button>
              <Button
                onClick={handleStartExam}
                loading={starting}
                size="lg"
                className="px-8"
              >
                Start Exam
              </Button>
            </div>
          </div>

          {/* Warning Notice */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-red-600 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <span className="text-red-800 text-sm font-medium">
                Important: Once you start the exam, the timer will begin and cannot be paused.
              </span>
            </div>
          </div>
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
