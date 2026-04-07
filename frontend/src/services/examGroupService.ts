import { apiClient } from './apiClient';
import { ExamGroup } from '../types/api';

export const examGroupService = {
  async getGroups(): Promise<ExamGroup[]> {
    const data = await apiClient.get<{ groups: ExamGroup[] }>('/exam-groups');
    return data.groups || [];
  },

  async getGroupsFlat(): Promise<ExamGroup[]> {
    const data = await apiClient.get<{ groups: ExamGroup[] }>('/exam-groups/flat');
    return data.groups || [];
  },

  async createGroup(groupData: Partial<ExamGroup>): Promise<ExamGroup> {
    const data = await apiClient.post<{ group: ExamGroup }>('/exam-groups', groupData);
    return data.group;
  },

  async deleteGroup(id: string): Promise<void> {
    return apiClient.delete(`/exam-groups/${id}`);
  },
};
