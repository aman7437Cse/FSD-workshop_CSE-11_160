import axiosInstance from './axiosInstance';

export const departmentApi = {
  list: (params) => axiosInstance.get('/departments', { params }),
  getById: (id) => axiosInstance.get(`/departments/${id}`),
  create: (payload) => axiosInstance.post('/departments', payload),
  update: (id, payload) => axiosInstance.put(`/departments/${id}`, payload),
  remove: (id) => axiosInstance.delete(`/departments/${id}`),
};

