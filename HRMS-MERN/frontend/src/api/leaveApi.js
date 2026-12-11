import axiosInstance from './axiosInstance';

export const leaveApi = {
  apply: (payload) => axiosInstance.post('/leaves', payload),
  list: (params) => axiosInstance.get('/leaves', { params }),
  getMy: (params) => axiosInstance.get('/leaves/my', { params }),
  getById: (id) => axiosInstance.get(`/leaves/${id}`),
  updateStatus: (id, payload) => axiosInstance.put(`/leaves/${id}/status`, payload),
  cancel: (id) => axiosInstance.put(`/leaves/${id}/cancel`),
  calendar: (params) => axiosInstance.get('/leaves/calendar', { params }),
  getPolicy: () => axiosInstance.get('/leaves/policy'),
  updatePolicy: (payload) => axiosInstance.put('/leaves/policy', payload),
  updateEmployeeBalances: (employeeId, payload) =>
    axiosInstance.put(`/leaves/balances/${employeeId}`, payload),
};

