import axiosInstance from './axiosInstance';

export const notificationApi = {
  list: (params) => axiosInstance.get('/notifications', { params }),
  markRead: (id) => axiosInstance.patch(`/notifications/${id}/read`),
  markAllRead: () => axiosInstance.patch('/notifications/read-all'),
  remove: (id) => axiosInstance.delete(`/notifications/${id}`),
  postAnnouncement: (payload) => axiosInstance.post('/notifications/announcements', payload),
};

