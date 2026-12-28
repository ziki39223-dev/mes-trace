import axios from 'axios';
import type { Task, Tag, AuthResponse, LoginData, RegisterData, CreateTaskData, UpdateTaskData, MesLot, MesProcessStep, MesRecipeParam, MesTrace, MesWip } from '../types';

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

export const mesAPI = {
  getSteps: async (): Promise<MesProcessStep[]> => {
    const response = await api.get('/mes/steps');
    return response.data;
  },
  listLots: async (params?: { status?: string; stage?: string; search?: string; page?: number; limit?: number }): Promise<{ lots: MesLot[]; total: number; page: number; limit: number }> => {
    const response = await api.get('/mes/lots', { params });
    return response.data;
  },
  createLot: async (data: { lotNo: string; productCode: string; productName: string; waferCount?: number; priority?: number }): Promise<MesLot> => {
    const response = await api.post('/mes/lots', data);
    return response.data;
  },
  report: async (id: number, data: { stepCode?: string; operator?: string; equipmentCode?: string; quantity?: number; goodQty?: number; comment?: string; recipeId?: string; recipeParams?: { name: string; value: string | number }[] }): Promise<{ lot: MesLot }> => {
    const response = await api.post(`/mes/lots/${id}/report`, data);
    return response.data;
  },
  holdLot: async (id: number, data: { reason: string; operator?: string }): Promise<MesLot> => {
    const response = await api.post(`/mes/lots/${id}/hold`, data);
    return response.data;
  },
  releaseLot: async (id: number, data?: { operator?: string; comment?: string }): Promise<MesLot> => {
    const response = await api.post(`/mes/lots/${id}/release`, data ?? {});
    return response.data;
  },
  scrapLot: async (id: number, data: { reason: string; operator?: string }): Promise<MesLot> => {
    const response = await api.post(`/mes/lots/${id}/scrap`, data);
    return response.data;
  },
  getTrace: async (id: number): Promise<MesTrace> => {
    const response = await api.get(`/mes/lots/${id}/trace`);
    return response.data;
  },
  getRecipeParams: async (id: number): Promise<{ lotId: number; lotNo: string; recipeParams: MesRecipeParam[] }> => {
    const response = await api.get(`/mes/lots/${id}/recipe-params`);
    return response.data;
  },
  getWip: async (): Promise<MesWip> => {
    const response = await api.get('/mes/wip');
    return response.data;
  },
};
