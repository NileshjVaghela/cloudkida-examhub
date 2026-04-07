'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert } from '@/components/ui';
import { resultsService } from '@/services/resultsService';

interface QuestionResult {
  questionId: string;
  questionText: string;
  selectedAnswer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
  marksObtained: number;
  marksAvailable: number;
}

interface ResultData {
  attemptId: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passStatus: string;
  questionResults: QuestionResult[];
}

export default function AttemptResultsPage() {
  const [result, setResult] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const params = useParams();
  const attemptId = params.id as string;

  useEffect(() => {
    if (attemptId) {
      fetchResult();
    }
  }, [attemptId]);

  const fetchResult = async () => {
    try {
      const data = await resultsService.getAttemptResults(attemptId);
      setResult(data as unknown as ResultData);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load results');
    } finally {
      setLoading(false);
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

  if (error || !result) {
    return (
      <ProtectedRoute>
        <MainLayout>
          <Alert type="error" message={error || 'Results not found'} />
        </MainLayout>
      </ProtectedRoute>
    );
  }

  const isPassed = result.passStatus === 'pass' || result.percentage >= 60;
  const correctCount = result.questionResults.filter(q => q.isCorrect).length;

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Exam Results</h1>
            <p className="text-gray-600">Your performance summary</p>
          </div>

          <div className="bg-white p-8 rounded-lg shadow">
            <div className="text-center mb-8">
              <div className={`inline-flex px-6 py-3 rounded-full text-2xl font-bold ${
                isPassed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {isPassed ? 'PASS' : 'FAIL'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">{result.totalScore}/{result.maxScore}</div>
                <div className="text-sm text-gray-600">Total Score</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">{result.percentage.toFixed(1)}%</div>
                <div className="text-sm text-gray-600">Percentage</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">
                  {correctCount}/{result.questionResults.length}
                </div>
                <div className="text-sm text-gray-600">Correct Answers</div>
              </div>
            </div>

            <div className="text-center">
              <Link href="/dashboard">
                <Button size="lg">Back to Dashboard</Button>
              </Link>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Question-wise Results</h2>
            <div className="space-y-4">
              {result.questionResults.map((qr, index) => (
                <div key={qr.questionId} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-medium text-gray-900">
                      Q{index + 1}: {qr.questionText}
                    </h3>
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        qr.isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {qr.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                      <span className="text-sm text-gray-500">
                        {qr.marksObtained}/{qr.marksAvailable}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-500 mb-1">Your Answer</label>
                      <div className={`p-2 rounded border ${
                        qr.isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                      }`}>
                        {qr.selectedAnswer || 'Not answered'}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-500 mb-1">Correct Answer</label>
                      <div className="p-2 rounded border bg-green-50 border-green-200">
                        {qr.correctAnswer}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
