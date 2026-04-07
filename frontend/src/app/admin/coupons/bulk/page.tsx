'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert } from '@/components/ui';
import { couponService } from '@/services/couponService';
import { examService } from '@/services/examService';

export default function BulkCreateCouponPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [form, setForm] = useState({ examId: '', validFrom: '', validUntil: '', responsiblePersons: '', batchName: '', instructions: '' });
  const [usersText, setUsersText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const router = useRouter();

  useEffect(() => { examService.getAllExams().then(setExams).catch(() => {}); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const responsiblePersons = form.responsiblePersons.split(',').map(e => e.trim()).filter(Boolean);
      const users = usersText.trim().split('\n').map(line => {
        const [email, ...nameParts] = line.split(',');
        return { email: email.trim(), name: nameParts.join(',').trim() || email.trim() };
      }).filter(u => u.email);

      const res = await couponService.createBulk({ ...form, responsiblePersons, users });
      setResult(res);
    } catch (e: any) {
      setError(e.response?.data?.error || 'Failed to create coupons');
    } finally { setLoading(false); }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  if (result) return (
    <AdminRoute><MainLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Bulk Create Complete</h1>
        <div className="bg-white p-6 rounded-lg shadow space-y-4">
          <div className="text-green-600 text-lg font-medium">✅ Created {result.created} coupons</div>
          {result.failed > 0 && <div className="text-red-600">❌ Failed: {result.failed}</div>}
          <Button onClick={() => router.push('/admin/coupons')}>View All Coupons</Button>
        </div>
      </div>
    </MainLayout></AdminRoute>
  );

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">Bulk Create Coupons</h1>
          {error && <Alert type="error" message={error} />}
          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Exam *</label>
                <select value={form.examId} onChange={e => set('examId', e.target.value)} required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500">
                  <option value="">Select exam...</option>
                  {exams.filter(e => e.status === 'published').map(e => (
                    <option key={e.id} value={e.id}>{e.title}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Valid From *" type="datetime-local" value={form.validFrom} onChange={e => set('validFrom', e.target.value)} required />
                <Input label="Valid Until *" type="datetime-local" value={form.validUntil} onChange={e => set('validUntil', e.target.value)} required />
              </div>
              <Input label="Responsible Persons * (comma-separated)" value={form.responsiblePersons} onChange={e => set('responsiblePersons', e.target.value)} required />
              <Input label="Batch Name *" value={form.batchName} onChange={e => set('batchName', e.target.value)} required placeholder="e.g., April 2026 SAP Batch" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Users * (one per line: email, name)</label>
                <textarea value={usersText} onChange={e => setUsersText(e.target.value)} rows={8} required
                  placeholder={"user1@company.com, John Doe\nuser2@company.com, Jane Smith"}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono text-sm focus:ring-2 focus:ring-blue-500" />
                <p className="text-xs text-gray-500 mt-1">Format: email, name (one per line)</p>
              </div>
              <div className="flex justify-end space-x-3">
                <Button type="button" variant="secondary" onClick={() => router.push('/admin/coupons')}>Cancel</Button>
                <Button type="submit" loading={loading}>Create Coupons</Button>
              </div>
            </form>
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
