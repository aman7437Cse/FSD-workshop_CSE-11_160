import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const apiError = error.response?.data || {
      success: false,
      message: error.message || 'Network error',
      code: 'NETWORK_ERROR',
    };
    apiError.status = error.response?.status;
    return Promise.reject(apiError);
  }
);

export default axiosInstance;
