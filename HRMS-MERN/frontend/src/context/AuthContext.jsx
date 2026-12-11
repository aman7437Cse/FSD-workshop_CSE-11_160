import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

function normalizeSession(payload) {
  if (!payload?.user) return null;
  const { user, employee } = payload;
  return {
    _id: user._id,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    employeeId: employee?._id || null,
    employeeCode: employee?.employeeCode || '',
    firstName: employee?.firstName || user.email.split('@')[0],
    lastName: employee?.lastName || '',
    designation: employee?.designation || user.role,
    department: employee?.departmentId || null,
    hasDirectReports: Boolean(payload.hasDirectReports),
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.me();
      const session = normalizeSession(res.data);
      setUser(session);
      return session;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async ({ email, password }) => {
    const res = await authApi.login({ email, password });
    const session = normalizeSession(res.data);
    setUser(session);
    return session;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    return res.data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  };

  const forgotPassword = async (email) => {
    const res = await authApi.forgotPassword({ email });
    return res.data;
  };

  const resetPassword = async ({ token, newPassword }) => {
    const res = await authApi.resetPassword({ token, newPassword });
    return res.data;
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    const res = await authApi.changePassword({ currentPassword, newPassword });
    return res.data;
  };

  const updateSessionUser = (patch) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isCheckingAuth,
        login,
        register,
        logout,
        forgotPassword,
        resetPassword,
        changePassword,
        refreshUser,
        updateSessionUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
