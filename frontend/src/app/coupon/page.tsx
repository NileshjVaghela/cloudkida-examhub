'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert } from '@/components/ui';
import { couponService } from '@/services/couponService';
import { useAuth } from '@/contexts/AuthContext';

export default function CouponPage() {
  const [couponCode, setCouponCode] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user?.email) setEmail(user.email);
  }, [user]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await couponService.redeemCoupon(couponCode.trim(), email.trim());
      if (result.valid && result.examId) {
        // Store session token and redirect to exam
        sessionStorage.setItem('couponSession', result.sessionToken);
        sessionStorage.setItem('couponExamId', result.examId);
        router.push(`/exams/${result.examId}/start`);
      } else {
        setError(result.error || 'Invalid coupon');
      }
    } catch (e: any) {
      setError(e.response?.data?.error || 'Failed to redeem coupon');
    } finally { setLoading(false); }
  };

  return (
    <ProtectedRoute>
      <MainLayout>
        <div className="max-w-md mx-auto mt-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Exam Coupon</h1>
            <p className="text-gray-600 mt-2">Enter your coupon code to access your assigned exam</p>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleRedeem} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
              />
              <Input
                label="Coupon Code"
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
                required
                placeholder="Enter your coupon code"
              />
              <Button type="submit" className="w-full" loading={loading} disabled={!couponCode || !email}>
                Redeem Coupon
              </Button>
            </form>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
            <p className="font-medium mb-1">How it works:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Enter the email address where you received the coupon</li>
              <li>Enter the coupon code from your email</li>
              <li>You will be directed to your assigned exam</li>
              <li>Complete the exam within the validity period</li>
            </ol>
          </div>
        </div>
      </MainLayout>
    </ProtectedRoute>
  );
}
