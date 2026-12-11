import axiosInstance from './axiosInstance';

export const payrollApi = {
  list: (params) => axiosInstance.get('/payroll', { params }),
  generate: (payload) => axiosInstance.post('/payroll/generate', payload),
  getMy: (params) => axiosInstance.get('/payroll/my', { params }),
  getById: (id) => axiosInstance.get(`/payroll/${id}`),
  update: (id, payload) => axiosInstance.put(`/payroll/${id}`, payload),
  listStructures: (params) => axiosInstance.get('/payroll/structures', { params }),
  updateSalaryStructure: (employeeId, payload) =>
    axiosInstance.put(`/payroll/salary-structure/${employeeId}`, payload),
  downloadSlipPdf: (id) =>
    axiosInstance.get(`/payroll/${id}/slip`, {
      responseType: 'blob',
    }),
};

