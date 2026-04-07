'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Alert, LoadingSpinner } from '@/components/ui';
import { couponService } from '@/services/couponService';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  active: 'bg-blue-100 text-blue-800',
  used: 'bg-green-100 text-green-800',
  expired: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { fetchCoupons(); }, [statusFilter, page]);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const data = await couponService.getCoupons({ status: statusFilter || undefined, page, limit: 20 });
      setCoupons(data.coupons || []);
      setTotal(data.total || 0);
    } catch { setError('Failed to load coupons'); }
    finally { setLoading(false); }
  };

  const stats = {
    total: total,
    pending: coupons.filter(c => c.status === 'pending').length,
    active: coupons.filter(c => c.status === 'active').length,
    used: coupons.filter(c => c.status === 'used').length,
    expired: coupons.filter(c => c.status === 'expired').length,
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this coupon?')) return;
    try { await couponService.cancelCoupon(id); setSuccess('Coupon cancelled'); fetchCoupons(); }
    catch (e: any) { setError(e.response?.data?.error || 'Failed'); }
  };

  const handleApprove = async (id: string) => {
    const notes = prompt('Approval notes (optional):') || '';
    try { await couponService.approveResult(id, notes); setSuccess('Result approved, email sent'); fetchCoupons(); }
    catch (e: any) { setError(e.response?.data?.error || 'Failed'); }
  };

  const handleResend = async (id: string) => {
    try { await couponService.resendEmail(id); setSuccess('Email resent'); }
    catch (e: any) { setError(e.response?.data?.error || 'Failed'); }
  };

  const exportCSV = () => {
    const rows = [['Coupon Code', 'User Name', 'User Email', 'Exam', 'Batch', 'Valid Until', 'Status']];
    coupons.forEach(c => rows.push([c.couponId, c.userName, c.userEmail, c.examTitle, c.batchName || '', c.validUntil, c.status]));
    const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv); a.download = 'coupons.csv'; a.click();
  };

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-gray-900">Coupon Management</h1>
            <div className="flex space-x-2">
              <Button variant="secondary" onClick={exportCSV}>Export CSV</Button>
              <Link href="/admin/coupons/new"><Button>+ Create Coupon</Button></Link>
              <Link href="/admin/coupons/bulk"><Button variant="secondary">Bulk Create</Button></Link>
            </div>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}
          {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}

          {/* Stats */}
          <div className="grid grid-cols-5 gap-4">
            {Object.entries(stats).map(([k, v]) => (
              <div key={k} className="bg-white p-4 rounded-lg shadow text-center">
                <div className="text-2xl font-bold text-gray-900">{v}</div>
                <div className="text-sm text-gray-500 capitalize">{k}</div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex space-x-2">
            {['', 'pending', 'active', 'used', 'expired', 'cancelled'].map(s => (
              <button key={s} onClick={() => { setStatusFilter(s); setPage(1); }}
                className={`px-3 py-1 rounded text-sm ${statusFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                {s || 'All'}
              </button>
            ))}
          </div>

          {loading ? <div className="flex justify-center py-8"><LoadingSpinner size="lg" /></div> : (
            <div className="bg-white rounded-lg shadow overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>{['User', 'Exam', 'Batch', 'Valid Until', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {coupons.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No coupons found</td></tr>
                  ) : coupons.map(c => (
                    <tr key={c.couponId} className="hover:bg-gray-50">
                      <td className="px-4 py-3"><div className="text-sm font-medium">{c.userName}</div><div className="text-xs text-gray-500">{c.userEmail}</div></td>
                      <td className="px-4 py-3 text-sm">{c.examTitle}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{c.batchName || '—'}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{new Date(c.validUntil).toLocaleDateString()}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] || ''}`}>{c.status}</span></td>
                      <td className="px-4 py-3">
                        <div className="flex space-x-2 text-xs">
                          {c.status === 'used' && !c.resultApproved && <button onClick={() => handleApprove(c.couponId)} className="text-green-600 hover:underline">Approve</button>}
                          {['pending', 'active'].includes(c.status) && <>
                            <button onClick={() => handleResend(c.couponId)} className="text-blue-600 hover:underline">Resend</button>
                            <button onClick={() => handleCancel(c.couponId)} className="text-red-600 hover:underline">Cancel</button>
                          </>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > 20 && (
                <div className="flex justify-between items-center px-4 py-3 border-t">
                  <span className="text-sm text-gray-500">{(page-1)*20+1}–{Math.min(page*20, total)} of {total}</span>
                  <div className="flex space-x-2">
                    <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p-1)}>Prev</Button>
                    <Button variant="secondary" size="sm" disabled={page*20 >= total} onClick={() => setPage(p => p+1)}>Next</Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
