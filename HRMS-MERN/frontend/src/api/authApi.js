import axiosInstance from './axiosInstance';

export const authApi = {
  login: (payload) => axiosInstance.post('/auth/login', payload),
  register: (payload) => axiosInstance.post('/auth/register', payload),
  logout: () => axiosInstance.post('/auth/logout'),
  me: () => axiosInstance.get('/auth/me'),
  forgotPassword: (payload) => axiosInstance.post('/auth/forgot-password', payload),
  resetPassword: (payload) => axiosInstance.post('/auth/reset-password', payload),
  changePassword: (payload) => axiosInstance.patch('/auth/change-password', payload),
};

