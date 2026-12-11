import axiosInstance from './axiosInstance';

export const attendanceApi = {
  checkIn: (payload = {}) => axiosInstance.post('/attendance/checkin', payload),
  checkOut: (payload = {}) => axiosInstance.post('/attendance/checkout', payload),
  getMy: (params) => axiosInstance.get('/attendance/my', { params }),
  list: (params) => axiosInstance.get('/attendance', { params }),
  getById: (id) => axiosInstance.get(`/attendance/${id}`),
  manual: (payload) => axiosInstance.post('/attendance/manual', payload),
  monthlyReport: (params) => axiosInstance.get('/attendance/reports/monthly', { params }),
  downloadMonthlyCsv: (params) =>
    axiosInstance.get('/attendance/reports/monthly', {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    }),
};

