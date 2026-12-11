import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { notificationApi } from '../api/notificationApi';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const NotificationContext = createContext(null);

const SOCKET_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api').replace(
  /\/api\/?$/,
  ''
);

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refreshNotifications = useCallback(
    async (params = { limit: 30 }) => {
      if (!isAuthenticated) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }
      setLoading(true);
      try {
        const res = await notificationApi.list(params);
        setNotifications(res.data?.items || []);
        setUnreadCount(res.data?.unreadCount || 0);
      } catch {
        // Silent fail on background poll
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n._id !== notif._id)]);
      setUnreadCount((c) => c + 1);
      toast.info(notif.title, notif.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, toast]);

  const markAsRead = async (id) => {
    try {
      await notificationApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      toast.error('Failed to mark read', err.message);
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      toast.error('Failed to mark all read', err.message);
    }
  };

  const deleteOne = async (id) => {
    try {
      const target = notifications.find((n) => n._id === id);
      await notificationApi.remove(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (target && !target.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  const postAnnouncement = async (payload) => {
    const res = await notificationApi.postAnnouncement(payload);
    await refreshNotifications();
    return res.data;
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        deleteOne,
        postAnnouncement,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}

