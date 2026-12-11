import axiosInstance from './axiosInstance';

export const reportApi = {
  employees: (params) => axiosInstance.get('/reports/employees', { params }),
  departments: (params) => axiosInstance.get('/reports/departments', { params }),
  attendance: (params) => axiosInstance.get('/reports/attendance', { params }),
  leaves: (params) => axiosInstance.get('/reports/leaves', { params }),
  payroll: (params) => axiosInstance.get('/reports/payroll', { params }),
  downloadCsv: (type, params) =>
    axiosInstance.get(`/reports/${type}`, {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    }),
};

