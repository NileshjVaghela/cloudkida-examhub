'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { LoadingSpinner, Alert } from '@/components/ui';
import { analyticsService } from '@/services/analyticsService';

export default function AnalyticsPage() {
  const [stats, setStats] = useState<any>(null);
  const [distribution, setDistribution] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      analyticsService.getDashboardStats(),
      analyticsService.getScoreDistribution(),
      analyticsService.getExamLeaderboard(),
      analyticsService.getUserAnalytics(),
    ]).then(([s, d, e, u]) => {
      setStats(s); setDistribution(d); setExams(e); setUsers(u);
    }).catch(() => setError('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <AdminRoute><MainLayout><div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div></MainLayout></AdminRoute>;

  const distTotal = distribution ? (distribution.range_0_25 + distribution.range_25_50 + distribution.range_50_75 + distribution.range_75_100) || 1 : 1;

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
          {error && <Alert type="error" message={error} />}

          {/* Overview Cards */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Users', value: stats.totalUsers, color: 'blue', icon: '👥' },
                { label: 'Total Exams', value: stats.totalExams, color: 'green', icon: '📝' },
                { label: 'Total Attempts', value: stats.totalAttempts, color: 'purple', icon: '🎯' },
                { label: 'Avg Score', value: `${stats.averageScore}%`, color: 'orange', icon: '📊' },
                { label: 'Completion Rate', value: `${stats.completionRate}%`, color: 'teal', icon: '✅' },
                { label: 'Total Questions', value: stats.totalQuestions, color: 'pink', icon: '❓' },
                { label: 'Recent Attempts (30d)', value: stats.recentAttempts, color: 'indigo', icon: '📈' },
                { label: 'New Users (30d)', value: stats.recentUsers, color: 'cyan', icon: '🆕' },
              ].map((card, i) => (
                <div key={i} className="bg-white p-4 rounded-lg shadow">
                  <div className="text-2xl mb-1">{card.icon}</div>
                  <div className="text-2xl font-bold text-gray-900">{card.value}</div>
                  <div className="text-sm text-gray-500">{card.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Score Distribution */}
          {distribution && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Score Distribution</h2>
              <div className="space-y-3">
                {[
                  { label: '0-25%', value: distribution.range_0_25 || 0, color: 'bg-red-500' },
                  { label: '25-50%', value: distribution.range_25_50 || 0, color: 'bg-orange-500' },
                  { label: '50-75%', value: distribution.range_50_75 || 0, color: 'bg-yellow-500' },
                  { label: '75-100%', value: distribution.range_75_100 || 0, color: 'bg-green-500' },
                ].map((bar, i) => (
                  <div key={i} className="flex items-center">
                    <span className="w-20 text-sm text-gray-600">{bar.label}</span>
                    <div className="flex-1 bg-gray-200 rounded-full h-6 mx-3">
                      <div className={`${bar.color} h-6 rounded-full flex items-center justify-end pr-2`}
                        style={{ width: `${Math.max((bar.value / distTotal) * 100, 2)}%` }}>
                        <span className="text-xs text-white font-medium">{bar.value}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Exam Performance */}
          {exams.length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Exam Performance</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Exam</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Attempts</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Score</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {exams.map((exam, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{exam.title}</td>
                        <td className="px-4 py-3 text-sm text-right text-gray-900">{exam.attempts}</td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={`font-medium ${Number(exam.avgScore) >= 50 ? 'text-green-600' : 'text-red-600'}`}>{exam.avgScore}%</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={`font-medium ${Number(exam.passRate) >= 50 ? 'text-green-600' : 'text-red-600'}`}>{exam.passRate}%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* User Performance */}
          {users.length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">User Performance</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Attempts</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Completed</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Score</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Passed</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Last Active</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {users.map((u, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{u.email}</td>
                        <td className="px-4 py-3 text-sm text-right">{u.totalAttempts}</td>
                        <td className="px-4 py-3 text-sm text-right">{u.completedAttempts}</td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={`font-medium ${Number(u.avgScore) >= 50 ? 'text-green-600' : Number(u.avgScore) > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                            {u.avgScore ? `${u.avgScore}%` : '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">{u.passed}</td>
                        <td className="px-4 py-3 text-sm text-right text-gray-500">
                          {u.lastActive ? new Date(u.lastActive).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          {u.totalAttempts > 0 && (
                            <Link href={`/admin/analytics/users/${u.id}`} className="text-blue-600 hover:underline">View</Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
