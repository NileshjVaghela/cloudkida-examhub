import { apiClient } from './apiClient';

export const analyticsService = {
  async getDashboardStats() {
    const data = await apiClient.get<{ stats: any }>('/admin/dashboard/stats');
    return data.stats;
  },
  async getScoreDistribution() {
    const data = await apiClient.get<{ distribution: any }>('/admin/analytics/scores');
    return data.distribution;
  },
  async getExamLeaderboard() {
    const data = await apiClient.get<{ exams: any[] }>('/admin/analytics/exams');
    return data.exams || [];
  },
  async getUserAnalytics() {
    const data = await apiClient.get<{ users: any[] }>('/admin/analytics/users');
    return data.users || [];
  },
  async getUserDetail(userId: string) {
    return apiClient.get<any>(`/admin/analytics/users/${userId}`);
  },
  async getExamAnalytics(examId: string) {
    const data = await apiClient.get<{ analytics: any }>(`/admin/exams/${examId}/analytics`);
    return data.analytics;
  },
};
