'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert } from '@/components/ui';
import { couponService } from '@/services/couponService';
import { examService } from '@/services/examService';

export default function CreateCouponPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [form, setForm] = useState({ examId: '', userEmail: '', userName: '', validFrom: '', validUntil: '', responsiblePersons: '', batchName: '', instructions: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => { examService.getAllExams().then(setExams).catch(() => {}); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const responsiblePersons = form.responsiblePersons.split(',').map(e => e.trim()).filter(Boolean);
      await couponService.createCoupon({ ...form, responsiblePersons });
      router.push('/admin/coupons');
    } catch (e: any) {
      setError(e.response?.data?.error || 'Failed to create coupon');
    } finally { setLoading(false); }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-gray-900">Create Coupon</h1>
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
              <Input label="User Email *" type="email" value={form.userEmail} onChange={e => set('userEmail', e.target.value)} required />
              <Input label="User Name *" value={form.userName} onChange={e => set('userName', e.target.value)} required />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Valid From *" type="datetime-local" value={form.validFrom} onChange={e => set('validFrom', e.target.value)} required />
                <Input label="Valid Until *" type="datetime-local" value={form.validUntil} onChange={e => set('validUntil', e.target.value)} required />
              </div>
              <Input label="Responsible Persons * (comma-separated emails)" value={form.responsiblePersons} onChange={e => set('responsiblePersons', e.target.value)} required placeholder="manager@company.com, hr@company.com" />
              <Input label="Batch Name (optional)" value={form.batchName} onChange={e => set('batchName', e.target.value)} placeholder="e.g., April 2026 SAP Batch" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Instructions (optional)</label>
                <textarea value={form.instructions} onChange={e => set('instructions', e.target.value)} rows={3} maxLength={500}
                  placeholder="Special instructions for the user..." className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex justify-end space-x-3">
                <Button type="button" variant="secondary" onClick={() => router.push('/admin/coupons')}>Cancel</Button>
                <Button type="submit" loading={loading}>Create Coupon</Button>
              </div>
            </form>
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
