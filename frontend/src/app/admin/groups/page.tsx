'use client';

import { useState, useEffect } from 'react';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert, LoadingSpinner } from '@/components/ui';
import { examGroupService } from '@/services/examGroupService';
import { ExamGroup } from '@/types/api';

export default function ManageGroupsPage() {
  const [groups, setGroups] = useState<ExamGroup[]>([]);
  const [flatGroups, setFlatGroups] = useState<ExamGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => { fetchGroups(); }, []);

  const fetchGroups = async () => {
    try {
      const [tree, flat] = await Promise.all([
        examGroupService.getGroups(),
        examGroupService.getGroupsFlat(),
      ]);
      setGroups(tree);
      setFlatGroups(flat);
    } catch (err: any) {
      setError('Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError('');
    setSuccess('');
    try {
      await examGroupService.createGroup({
        name: name.trim(),
        description: description.trim() || null,
        parentId: parentId || null,
      });
      setName('');
      setDescription('');
      setParentId('');
      setSuccess('Group created successfully');
      fetchGroups();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, groupName: string) => {
    if (!confirm(`Delete "${groupName}" and all its subgroups?`)) return;
    setError('');
    setSuccess('');
    try {
      await examGroupService.deleteGroup(id);
      setSuccess(`"${groupName}" deleted`);
      fetchGroups();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete group');
    }
  };

  const renderGroup = (group: ExamGroup, level: number = 0): React.ReactNode => (
    <div key={group.id} className={`${level > 0 ? 'ml-6 border-l-2 border-gray-200 pl-4' : ''}`}>
      <div className="flex items-center justify-between py-3 px-4 bg-white rounded-lg shadow-sm mb-2">
        <div>
          <span className="text-gray-400 mr-2">{level === 0 ? '📁' : '📂'}</span>
          <span className="font-medium text-gray-900">{group.name}</span>
          {group.description && <span className="text-sm text-gray-500 ml-2">— {group.description}</span>}
          <span className="text-xs text-gray-400 ml-2">({group.examCount || 0} exams)</span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => handleDelete(group.id, group.name)}>
          Delete
        </Button>
      </div>
      {group.children?.map(child => renderGroup(child, level + 1))}
    </div>
  );

  if (loading) {
    return (
      <AdminRoute>
        <MainLayout><div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div></MainLayout>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">Manage Exam Groups</h1>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}
          {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}

          {/* Create Group Form */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Create New Group</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <Input label="Group Name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g., AWS Certifications" />
              <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Parent Group (optional)</label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">— Top Level (no parent) —</option>
                  {flatGroups.map(g => (
                    <option key={g.id} value={g.id}>{g.parentId ? '  ↳ ' : ''}{g.name}</option>
                  ))}
                </select>
              </div>
              <Button type="submit" loading={creating} disabled={!name.trim()}>Create Group</Button>
            </form>
          </div>

          {/* Group Tree */}
          <div className="bg-gray-50 p-6 rounded-lg">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Existing Groups</h2>
            {groups.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No groups created yet</p>
            ) : (
              <div className="space-y-2">{groups.map(g => renderGroup(g))}</div>
            )}
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
