'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { LoadingSpinner, Alert } from '@/components/ui';
import { analyticsService } from '@/services/analyticsService';

export default function UserDetailPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const params = useParams();
  const userId = params.id as string;

  useEffect(() => {
    analyticsService.getUserDetail(userId)
      .then(setData)
      .catch(() => setError('Failed to load user data'))
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) return <AdminRoute><MainLayout><div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div></MainLayout></AdminRoute>;

  if (!data) return <AdminRoute><MainLayout><Alert type="error" message={error || 'User not found'} /></MainLayout></AdminRoute>;

  const { user, attempts, domainPerformance } = data;
  const completed = attempts.filter((a: any) => a.status === 'submitted');
  const avgScore = completed.length > 0 ? (completed.reduce((s: number, a: any) => s + (Number(a.percentage) || 0), 0) / completed.length).toFixed(1) : '0';

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/admin/analytics" className="text-blue-600 hover:underline text-sm">← Back to Analytics</Link>
              <h1 className="text-2xl font-bold text-gray-900 mt-1">{user.email}</h1>
              <p className="text-sm text-gray-500">Joined: {new Date(user.createdAt).toLocaleDateString()}</p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-gray-900">{attempts.length}</div>
              <div className="text-sm text-gray-500">Total Attempts</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-gray-900">{completed.length}</div>
              <div className="text-sm text-gray-500">Completed</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className={`text-2xl font-bold ${Number(avgScore) >= 50 ? 'text-green-600' : 'text-red-600'}`}>{avgScore}%</div>
              <div className="text-sm text-gray-500">Avg Score</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-2xl font-bold text-green-600">{completed.filter((a: any) => Number(a.percentage) >= 50).length}</div>
              <div className="text-sm text-gray-500">Passed</div>
            </div>
          </div>

          {/* Domain Performance */}
          {domainPerformance.length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Performance by Domain</h2>
              <div className="space-y-3">
                {domainPerformance.map((d: any, i: number) => (
                  <div key={i} className="flex items-center">
                    <span className="w-48 text-sm text-gray-700 truncate">{d.groupName}</span>
                    <div className="flex-1 bg-gray-200 rounded-full h-6 mx-3">
                      <div className={`h-6 rounded-full flex items-center justify-end pr-2 ${Number(d.avgScore) >= 50 ? 'bg-green-500' : 'bg-red-500'}`}
                        style={{ width: `${Math.max(Number(d.avgScore), 5)}%` }}>
                        <span className="text-xs text-white font-medium">{d.avgScore}%</span>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500 w-20 text-right">{d.attempts} attempts</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attempt History */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Attempt History</h2>
            {attempts.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No attempts yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Exam</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Score</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Time (min)</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {attempts.map((a: any, i: number) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{a.examTitle}</td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${a.status === 'submitted' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          {a.percentage !== null ? (
                            <span className={`font-medium ${Number(a.percentage) >= 50 ? 'text-green-600' : 'text-red-600'}`}>{Number(a.percentage).toFixed(1)}%</span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-gray-500">{a.timeTaken || '—'}</td>
                        <td className="px-4 py-3 text-sm text-right text-gray-500">{new Date(a.attemptDate).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
