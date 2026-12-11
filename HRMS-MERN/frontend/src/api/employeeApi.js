import axiosInstance from './axiosInstance';

export const employeeApi = {
  list: (params) => axiosInstance.get('/employees', { params }),
  getById: (id) => axiosInstance.get(`/employees/${id}`),
  getMe: () => axiosInstance.get('/employees/me'),
  create: (payload) => axiosInstance.post('/employees', payload),
  update: (id, payload) => axiosInstance.put(`/employees/${id}`, payload),
  remove: (id, params) => axiosInstance.delete(`/employees/${id}`, { params }),
};

