'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert } from '@/components/ui';
import { examService } from '@/services/examService';
import { examGroupService } from '@/services/examGroupService';
import { ExamGroup } from '@/types/api';

export default function CreateExamPage() {
  const [formData, setFormData] = useState({ title: '', description: '', duration: '', groupId: '' });
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    examGroupService.getGroupsFlat().then(setGroups).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await examService.createExam({
        title: formData.title,
        description: formData.description,
        durationMinutes: parseInt(formData.duration),
        groupId: formData.groupId || undefined,
      } as any);
      router.push('/admin/exams');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create exam');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isFormValid = formData.title && formData.description && formData.duration;

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Create New Exam</h1>
            <p className="text-gray-600">Set up a new examination</p>
          </div>

          {error && <Alert type="error" message={error} />}

          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Input label="Exam Title" value={formData.title} onChange={(e) => handleChange('title', e.target.value)} required placeholder="Enter exam title" />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea value={formData.description} onChange={(e) => handleChange('description', e.target.value)} required rows={4} placeholder="Enter exam description"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>

              <Input label="Duration (minutes)" type="number" value={formData.duration} onChange={(e) => handleChange('duration', e.target.value)} required min="1" placeholder="60" />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Exam Group (optional)</label>
                <select value={formData.groupId} onChange={(e) => handleChange('groupId', e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                  <option value="">— No Group —</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.parentId ? '  ↳ ' : ''}{g.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end space-x-4">
                <Button type="button" variant="secondary" onClick={() => router.push('/admin/exams')}>Cancel</Button>
                <Button type="submit" loading={loading} disabled={!isFormValid}>Create Exam</Button>
              </div>
            </form>
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
