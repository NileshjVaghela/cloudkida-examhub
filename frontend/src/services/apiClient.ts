import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
import { cognitoGetCurrentSession } from './cognitoService';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1');

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: { 'Content-Type': 'application/json' },
    });

    this.client.interceptors.request.use(async (config) => {
      // Try fresh token from Cognito session first, fall back to stored token
      const session = await cognitoGetCurrentSession();
      const token = session?.idToken || localStorage.getItem('idToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('idToken');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  async get<T>(url: string): Promise<T> {
    return (await this.client.get<T>(url)).data;
  }
  async post<T>(url: string, data?: any): Promise<T> {
    return (await this.client.post<T>(url, data)).data;
  }
  async put<T>(url: string, data?: any): Promise<T> {
    return (await this.client.put<T>(url, data)).data;
  }
  async patch<T>(url: string, data?: any): Promise<T> {
    return (await this.client.patch<T>(url, data)).data;
  }
  async delete<T>(url: string): Promise<T> {
    return (await this.client.delete<T>(url)).data;
  }
}

export const apiClient = new ApiClient();
