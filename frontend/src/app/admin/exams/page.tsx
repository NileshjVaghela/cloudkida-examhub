'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert, Modal } from '@/components/ui';
import { examService } from '@/services/examService';
import { Exam } from '@/types/api';

export default function ExamListPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; exam: Exam | null }>({
    isOpen: false,
    exam: null,
  });

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const data = await examService.getAllExams();
      setExams(data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (exam: Exam) => {
    try {
      await examService.deleteExam(exam.id);
      setExams(exams.filter(e => e.id !== exam.id));
      setDeleteModal({ isOpen: false, exam: null });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to delete exam');
    }
  };

  const handlePublishToggle = async (exam: Exam) => {
    try {
      const updatedExam = await examService.publishExam(exam.id);
      setExams(exams.map(e => e.id === exam.id ? updatedExam : e));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to update exam status');
    }
  };

  const filteredExams = exams.filter(exam => {
    const matchesSearch = exam.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         exam.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || exam.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      published: 'bg-green-100 text-green-800',
      archived: 'bg-red-100 text-red-800',
    };
    return colors[status] || colors.draft;
  };

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Manage Exams</h1>
              <p className="text-gray-600">Create, edit, and manage examination content</p>
            </div>
            <Link href="/admin/exams/new">
              <Button>Create New Exam</Button>
            </Link>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          {/* Filters */}
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Search exams..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Status</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {/* Exam List */}
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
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
                      Duration
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Marks
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredExams.map((exam) => (
                    <tr key={exam.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{exam.title}</div>
                          <div className="text-sm text-gray-500">{exam.description}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadge(exam.status)}`}>
                          {exam.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {exam.durationMinutes || exam.duration} min
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {exam.maxMarks || exam.totalMarks}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                        <Link href={`/admin/exams/${exam.id}`}>
                          <Button variant="secondary" size="sm">View</Button>
                        </Link>
                        <Link href={`/admin/exams/${exam.id}/questions`}>
                          <Button variant="secondary" size="sm">Questions</Button>
                        </Link>
                        <Button
                          variant={exam.status === 'published' ? 'secondary' : 'primary'}
                          size="sm"
                          onClick={() => handlePublishToggle(exam)}
                        >
                          {exam.status === 'published' ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDeleteModal({ isOpen: true, exam })}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {filteredExams.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-gray-500">No exams found</p>
                </div>
              )}
            </div>
          )}

          {/* Delete Confirmation Modal */}
          <Modal
            isOpen={deleteModal.isOpen}
            onClose={() => setDeleteModal({ isOpen: false, exam: null })}
            title="Delete Exam"
          >
            <div className="space-y-4">
              <p>Are you sure you want to delete "{deleteModal.exam?.title}"? This action cannot be undone.</p>
              <div className="flex justify-end space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => setDeleteModal({ isOpen: false, exam: null })}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={() => deleteModal.exam && handleDelete(deleteModal.exam)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
