'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert } from '@/components/ui';
import { PerformanceChart } from '@/components/PerformanceChart';
import { userService } from '@/services/userService';
import { Attempt, Exam } from '@/types/api';

export default function ResultsListPage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [attemptsData, examsData] = await Promise.all([
        userService.getUserAttempts(),
        userService.getPublishedExams(),
      ]);
      setAttempts(attemptsData);
      setExams(examsData);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load results');
    } finally {
      setLoading(false);
    }
  };

  const getExamTitle = (examId: string) => {
    const exam = exams.find(e => e.id === examId);
    return exam?.title || 'Unknown Exam';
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

  const getStatusBadge = (status: string) => {
    const colors = {
      IN_PROGRESS: 'bg-yellow-100 text-yellow-800',
      SUBMITTED: 'bg-blue-100 text-blue-800',
      EVALUATED: 'bg-green-100 text-green-800',
    };
    return colors[status as keyof typeof colors] || colors.SUBMITTED;
  };

  const getPassStatus = (percentage?: number) => {
    if (percentage === undefined) return null;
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

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">My Results</h1>
              <p className="text-gray-600">View your exam history and performance</p>
            </div>
            <Link href="/dashboard">
              <Button variant="secondary">Back to Dashboard</Button>
            </Link>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-blue-600">{attempts.length}</div>
              <div className="text-sm text-gray-600">Total Attempts</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-green-600">
                {attempts.filter(a => a.status === 'EVALUATED').length}
              </div>
              <div className="text-sm text-gray-600">Completed</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-purple-600">
                {attempts.length > 0 
                  ? (attempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / attempts.length).toFixed(1)
                  : 0}%
              </div>
              <div className="text-sm text-gray-600">Average Score</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-orange-600">
                {attempts.filter(a => a.percentage && a.percentage >= 60).length}
              </div>
              <div className="text-sm text-gray-600">Passed</div>
            </div>
          </div>

          {/* Performance Chart */}
          <PerformanceChart attempts={attempts} />

          {/* Results Table */}
          {attempts.length === 0 ? (
            <div className="bg-white p-12 rounded-lg shadow text-center">
              <p className="text-gray-500 mb-4">No exam attempts yet</p>
              <Link href="/dashboard">
                <Button>Take Your First Exam</Button>
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Exam
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Score
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Result
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {attempts.map((attempt) => {
                    const passStatus = getPassStatus(attempt.percentage);
                    return (
                      <tr key={attempt.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {getExamTitle(attempt.examId)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadge(attempt.status)}`}>
                            {attempt.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {attempt.percentage !== undefined ? `${attempt.percentage.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {passStatus && (
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              passStatus === 'PASS' 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {passStatus}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(attempt.startedAt)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          {attempt.status === 'EVALUATED' && (
                            <Link href={`/results/${attempt.id}/details`}>
                              <Button variant="secondary" size="sm">View Details</Button>
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
