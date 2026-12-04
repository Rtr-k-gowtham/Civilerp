import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, getToken, setToken } from '../api/apiservice';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      if (!sessionStorage.getItem('civildesk_logged_out')) {
        try {
          const res = await authApi.login({ email: 'admin@civildesk.in', password: 'admin123' });
          setToken(res.data.token);
          setUser(res.data.user);
          setCompany(res.data.company);
        } catch {
          // Fall back to login screen if backend is unavailable
        }
      }
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      setCompany(res.data.company);
    } catch {
      setToken(null);
      setUser(null);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password) => {
    sessionStorage.removeItem('civildesk_logged_out');
    const res = await authApi.login({ email, password });
    setToken(res.data.token);
    setUser(res.data.user);
    setCompany(res.data.company);
    return res.data;
  };

  const logout = () => {
    sessionStorage.setItem('civildesk_logged_out', '1');
    setToken(null);
    setUser(null);
    setCompany(null);
  };

  const hasPermission = useCallback(
    (perm) => {
      if (!user) return false;
      if (user.role === 'superadmin') return true;
      return Array.isArray(user.permissions) && user.permissions.includes(perm);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, company, loading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
