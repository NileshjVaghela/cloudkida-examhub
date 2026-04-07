'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert, LoadingSpinner } from '@/components/ui';
import { examService } from '@/services/examService';
import { examGroupService } from '@/services/examGroupService';
import { ExamGroup } from '@/types/api';

export default function EditExamPage() {
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [formData, setFormData] = useState({ title: '', description: '', duration: '', groupId: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;

  useEffect(() => {
    Promise.all([
      examService.getExamById(examId),
      examGroupService.getGroupsFlat().catch(() => []),
    ]).then(([examData, groupsData]) => {
      setGroups(groupsData);
      setFormData({
        title: examData.title,
        description: examData.description,
        duration: String(examData.durationMinutes || examData.duration),
        groupId: examData.groupId || '',
      });
    }).catch(() => setError('Failed to load exam'))
      .finally(() => setLoading(false));
  }, [examId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await examService.updateExam(examId, {
        title: formData.title,
        description: formData.description,
        durationMinutes: parseInt(formData.duration),
        groupId: formData.groupId || null,
      } as any);
      router.push(`/admin/exams/${examId}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to update exam');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return <AdminRoute><MainLayout><div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div></MainLayout></AdminRoute>;
  }

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">Edit Exam</h1>
          {error && <Alert type="error" message={error} />}
          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Input label="Exam Title" value={formData.title} onChange={(e) => handleChange('title', e.target.value)} required />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea value={formData.description} onChange={(e) => handleChange('description', e.target.value)} required rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <Input label="Duration (minutes)" type="number" value={formData.duration} onChange={(e) => handleChange('duration', e.target.value)} required min="1" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Exam Group (optional)</label>
                <select value={formData.groupId} onChange={(e) => handleChange('groupId', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-blue-500">
                  <option value="">— No Group —</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.parentId ? '  ↳ ' : ''}{g.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end space-x-4">
                <Button type="button" variant="secondary" onClick={() => router.push(`/admin/exams/${examId}`)}>Cancel</Button>
                <Button type="submit" loading={saving}>Save Changes</Button>
              </div>
            </form>
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
