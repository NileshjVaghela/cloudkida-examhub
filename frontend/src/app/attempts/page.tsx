'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert } from '@/components/ui';
import { userService } from '@/services/userService';
import { Attempt } from '@/types/api';

export default function AttemptsPage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAttempts();
  }, []);

  const fetchAttempts = async () => {
    try {
      const data = await userService.getUserAttempts();
      setAttempts(data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load attempts');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <MainLayout>
          <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
        </MainLayout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">My Attempts</h1>
          {error && <Alert type="error" message={error} onClose={() => setError('')} />}
          {attempts.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No exam attempts yet</p>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Exam</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Score</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="px-6 py-4 text-sm text-gray-900">{attempt.examId}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          attempt.status === 'submitted' ? 'bg-green-100 text-green-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {attempt.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {attempt.percentage !== undefined && attempt.percentage !== null
                          ? `${Number(attempt.percentage).toFixed(1)}%`
                          : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {new Date(attempt.startedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        {attempt.status === 'submitted' || attempt.status === 'auto_submitted' ? (
                          <Link href={`/attempts/${attempt.id}/results`}>
                            <Button variant="secondary" size="sm">View Results</Button>
                          </Link>
                        ) : attempt.status === 'in_progress' ? (
                          <Link href={`/exams/${attempt.examId}/attempt/${attempt.id}`}>
                            <Button size="sm">Resume</Button>
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
