import axios from 'axios';
import type { Task, Tag, AuthResponse, LoginData, RegisterData, CreateTaskData, UpdateTaskData } from '../types';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: async (data: LoginData): Promise<AuthResponse> => {
    const response = await api.post('/auth/login', data);
    return response.data;
  },
  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },
};

export const tasksAPI = {
  getAll: async (params?: { status?: string; priority?: string; page?: number; limit?: number; search?: string; sortBy?: string; sortOrder?: string }): Promise<{ tasks: Task[]; total: number; page: number; limit: number }> => {
    const response = await api.get('/tasks', { params });
    return response.data;
  },
  getById: async (id: number): Promise<Task> => {
    const response = await api.get(`/tasks/${id}`);
    return response.data;
  },
  create: async (data: CreateTaskData): Promise<Task> => {
    const response = await api.post('/tasks', data);
    return response.data;
  },
  update: async (id: number, data: UpdateTaskData): Promise<Task> => {
    const response = await api.put(`/tasks/${id}`, data);
    return response.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/tasks/${id}`);
  },
};

export const tagsAPI = {
  getAll: async (): Promise<Tag[]> => {
    const response = await api.get('/tags');
    return response.data;
  },
  create: async (data: { name: string; color?: string }): Promise<Tag> => {
    const response = await api.post('/tags', data);
    return response.data;
  },
  update: async (id: number, data: { name?: string; color?: string }): Promise<Tag> => {
    const response = await api.put(`/tags/${id}`, data);
    return response.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/tags/${id}`);
  },
};
