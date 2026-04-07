'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert } from '@/components/ui';
import { resultsService } from '@/services/resultsService';
import { AttemptResult } from '@/types/api';

export default function ResultDetailsPage() {
  const [result, setResult] = useState<AttemptResult | null>(null);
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
      setResult(data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load result details');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getPassStatus = (percentage: number) => {
    return percentage >= 60 ? 'PASS' : 'FAIL';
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
          <Alert type="error" message={error || 'Result details not found'} />
        </MainLayout>
      </ProtectedRoute>
    );
  }

  const passStatus = getPassStatus(result.percentage);

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Exam Result Details</h1>
              <p className="text-gray-600">Detailed breakdown of your performance</p>
            </div>
            <Link href="/results">
              <Button variant="secondary">Back to Results</Button>
            </Link>
          </div>

          {/* Result Summary */}
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="text-center mb-6">
              <div className={`inline-flex px-6 py-3 rounded-full text-2xl font-bold ${
                passStatus === 'PASS' 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {passStatus}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">{result.totalScore}</div>
                <div className="text-sm text-gray-600">Total Score</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">{result.percentage.toFixed(1)}%</div>
                <div className="text-sm text-gray-600">Percentage</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">
                  {result.answers.filter(a => a.isCorrect).length}/{result.answers.length}
                </div>
                <div className="text-sm text-gray-600">Correct Answers</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600 mb-2">
                  {((result.answers.filter(a => a.isCorrect).length / result.answers.length) * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-gray-600">Accuracy</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <label className="block text-gray-500 mb-1">Started At</label>
                <p className="text-gray-900">{formatDate(result.attempt.startedAt)}</p>
              </div>
              <div>
                <label className="block text-gray-500 mb-1">Submitted At</label>
                <p className="text-gray-900">
                  {result.attempt.submittedAt ? formatDate(result.attempt.submittedAt) : 'Not submitted'}
                </p>
              </div>
            </div>
          </div>

          {/* Performance Analysis */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Performance Analysis</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {result.answers.filter(a => a.isCorrect).length}
                </div>
                <div className="text-sm text-gray-600">Correct Answers</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {result.answers.filter(a => !a.isCorrect).length}
                </div>
                <div className="text-sm text-gray-600">Incorrect Answers</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {result.answers.reduce((sum, a) => sum + (a.isCorrect ? a.marks : 0), 0)}
                </div>
                <div className="text-sm text-gray-600">Marks Earned</div>
              </div>
            </div>
          </div>

          {/* Question-wise Results */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-medium text-gray-900 mb-6">Question-wise Results</h2>
            <div className="space-y-6">
              {result.answers.map((answer, index) => (
                <div key={answer.questionId} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-md font-medium text-gray-900">
                      Question {index + 1}
                    </h3>
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        answer.isCorrect 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {answer.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                      <span className="text-sm text-gray-500">
                        {answer.isCorrect ? answer.marks : 0} / {answer.marks} marks
                      </span>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-500 mb-1">
                        Your Answer
                      </label>
                      <div className={`p-3 rounded border ${
                        answer.isCorrect 
                          ? 'bg-green-50 border-green-200' 
                          : 'bg-red-50 border-red-200'
                      }`}>
                        <span className="font-medium">
                          {String.fromCharCode(65 + answer.selectedAnswerIndex)}.
                        </span>
                        <span className="ml-2">Option {answer.selectedAnswerIndex + 1}</span>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-500 mb-1">
                        Correct Answer
                      </label>
                      <div className="p-3 rounded border bg-green-50 border-green-200">
                        <span className="font-medium">
                          {String.fromCharCode(65 + answer.correctAnswerIndex)}.
                        </span>
                        <span className="ml-2">Option {answer.correctAnswerIndex + 1}</span>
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
