import { apiClient } from './apiClient';

export const couponService = {
  async getCoupons(params?: { status?: string; examId?: string; batchName?: string; page?: number; limit?: number }) {
    const q = new URLSearchParams(params as any).toString();
    return apiClient.get<any>(`/coupons${q ? '?' + q : ''}`);
  },
  async getCoupon(id: string) {
    return apiClient.get<{ coupon: any }>(`/coupons/${id}`);
  },
  async createCoupon(data: any) {
    return apiClient.post<{ coupon: any }>('/coupons', data);
  },
  async createBulk(data: any) {
    return apiClient.post<any>('/coupons/bulk', data);
  },
  async cancelCoupon(id: string) {
    return apiClient.delete(`/coupons/${id}`);
  },
  async approveResult(id: string, notes?: string) {
    return apiClient.post<{ coupon: any }>(`/coupons/${id}/approve`, { notes });
  },
  async extendValidity(id: string, validUntil: string) {
    return apiClient.patch<{ coupon: any }>(`/coupons/${id}/extend`, { validUntil });
  },
  async resendEmail(id: string) {
    return apiClient.post(`/coupons/${id}/resend`, {});
  },
  async sendBatchReminder(batchName: string) {
    return apiClient.post<{ sent: number }>(`/coupons/batch/${encodeURIComponent(batchName)}/remind`, {});
  },
  async redeemCoupon(couponCode: string, email: string) {
    return apiClient.post<{ valid: boolean; examId: string; sessionToken: string; error?: string }>('/coupons/redeem', { couponCode, email });
  },
};
