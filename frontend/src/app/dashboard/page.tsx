'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import { MainLayout } from '../../components/layout';
import { Button, LoadingSpinner, Alert } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { userService } from '../../services/userService';
import { examGroupService } from '../../services/examGroupService';
import { Exam, Attempt, ExamGroup } from '../../types/api';

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [examsData, attemptsData, groupsData] = await Promise.all([
        userService.getPublishedExams(),
        userService.getUserAttempts(),
        examGroupService.getGroups().catch(() => []),
      ]);
      setExams(examsData);
      setAttempts(attemptsData);
      setGroups(groupsData);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getAttemptForExam = (examId: string) => {
    return attempts.find(attempt => attempt.examId === examId);
  };

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const toggleGroup = (id: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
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
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600">Welcome back, {user?.email}</p>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          {/* Quick Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Available Exams</p>
                  <p className="text-2xl font-bold text-gray-900">{exams.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 rounded-lg">
                  <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Completed</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {attempts.filter(a => a.status === 'submitted' || a.status === 'EVALUATED').length}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow">
              <div className="flex items-center">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <svg className="w-6 h-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 00-2-2z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Average Score</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {attempts.length > 0 
                      ? (attempts.reduce((sum, a) => sum + (Number(a.percentage) || 0), 0) / attempts.length).toFixed(1)
                      : 0}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Available Exams - Grouped */}
          {(() => {
            const examRow = (exam: Exam) => {
              const attempt = getAttemptForExam(exam.id);
              return (
                <div key={exam.id} className="flex items-center justify-between py-2 px-3 hover:bg-gray-50 rounded border-b border-gray-100 last:border-0">
                  <div className="flex-1 min-w-0 mr-4">
                    <span className="text-sm font-medium text-gray-900 truncate block">{exam.title}</span>
                  </div>
                  <div className="flex items-center space-x-4 text-xs text-gray-500 shrink-0">
                    <span>{exam.maxMarks || exam.totalMarks} marks</span>
                    <span>{exam.durationMinutes || exam.duration} min</span>
                    {attempt ? (
                      <>
                        {attempt.status === 'submitted' && (
                          <span className={`font-medium ${Number(attempt.percentage || 0) >= 50 ? 'text-green-600' : 'text-red-600'}`}>
                            {Number(attempt.percentage || 0).toFixed(0)}%
                          </span>
                        )}
                        <Link href={`/attempts/${attempt.id}/results`}>
                          <span className="text-blue-600 hover:underline cursor-pointer">Results</span>
                        </Link>
                      </>
                    ) : (
                      <Link href={`/exams/${exam.id}/start`}>
                        <span className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700 cursor-pointer">Start</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            };

            const renderGroup = (group: ExamGroup, level: number = 0): React.ReactNode => {
              const groupExams = exams.filter(e => e.groupId === group.id);
              const hasContent = groupExams.length > 0 || (group.children && group.children.length > 0);
              if (!hasContent) return null;
              const childExamCount = (group.children || []).reduce((sum, c) => {
                return sum + exams.filter(e => e.groupId === c.id).length + (c.children || []).reduce((s2, c2) => s2 + exams.filter(e => e.groupId === c2.id).length, 0);
              }, 0);
              const totalExams = groupExams.length + childExamCount;
              const isOpen = level === 0 ? !collapsedGroups.has(group.id) : !collapsedGroups.has(group.id);
              return (
                <div key={group.id} className={`${level > 0 ? 'ml-4' : ''}`}>
                  <button onClick={() => toggleGroup(group.id)}
                    className="flex items-center w-full py-2 px-3 hover:bg-gray-100 rounded text-left">
                    <span className="text-gray-400 mr-2 text-xs">{isOpen ? '▼' : '▶'}</span>
                    <span className={`${level === 0 ? 'font-semibold' : 'font-medium'} text-sm text-gray-900`}>{group.name}</span>
                    <span className="text-xs text-gray-400 ml-2">({totalExams} exams)</span>
                  </button>
                  {isOpen && (
                    <div className="ml-4">
                      {groupExams.map(examRow)}
                      {group.children?.map(child => renderGroup(child, level + 1))}
                    </div>
                  )}
                </div>
              );
            };

            const allGroupIds = new Set<string>();
            const collectIds = (gs: ExamGroup[]) => { for (const g of gs) { allGroupIds.add(g.id); if (g.children) collectIds(g.children); } };
            collectIds(groups);
            const ungroupedExams = exams.filter(e => !e.groupId || !allGroupIds.has(e.groupId));

            return (
              <div className="bg-white rounded-lg shadow p-4">
                {groups.map(g => renderGroup(g))}
                {ungroupedExams.length > 0 && (
                  <div className={groups.length > 0 ? 'mt-4 pt-4 border-t' : ''}>
                    <p className="text-sm font-semibold text-gray-900 px-3 py-2">{groups.length > 0 ? 'Other Exams' : 'Available Exams'}</p>
                    {ungroupedExams.map(examRow)}
                  </div>
                )}
                {exams.length === 0 && (
                  <p className="text-gray-500 text-center py-8">No exams available at the moment</p>
                )}
              </div>
            );
          })()}

          {/* Recent Attempts */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Attempts</h2>
            {attempts.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No exam attempts yet</p>
            ) : (
              <div className="overflow-x-auto">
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
                        Date
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {attempts.slice(0, 5).map((attempt) => {
                      const exam = exams.find(e => e.id === attempt.examId);
                      return (
                        <tr key={attempt.id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {exam?.title || 'Unknown Exam'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              attempt.status === 'submitted' ? 'bg-green-100 text-green-800' :
                              attempt.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              {attempt.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {attempt.percentage !== undefined && attempt.percentage !== null ? `${Number(attempt.percentage).toFixed(1)}%` : '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatDate(attempt.startedAt)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            {attempt.status === 'submitted' && (
                              <Link href={`/attempts/${attempt.id}/results`}>
                                <Button variant="secondary" size="sm">View</Button>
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

          {isAdmin && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-blue-800 text-sm">
                  You have admin privileges. 
                  <Link href="/admin" className="font-medium underline ml-1">
                    Go to Admin Dashboard
                  </Link>
                </span>
              </div>
            </div>
          )}
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
