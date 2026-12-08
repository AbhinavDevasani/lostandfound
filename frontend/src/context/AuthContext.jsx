import React, { createContext, useContext, useEffect, useState } from 'react';
import { authAPI } from '../services/api';
import { getSafeErrorMessage } from '../utils/messages';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('lfd_token'));
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      if (!token) {
        if (active) {
          setUser(null);
          setAuthError('');
          setLoading(false);
        }
        return;
      }
      try {
        const res = await authAPI.me();
        if (active) {
          setUser(res.data.user);
          setAuthError('');
        }
      } catch (error) {
        if (active) {
          if ([401, 403].includes(error.response?.status)) {
            localStorage.removeItem('lfd_token');
            setToken(null);
            setUser(null);
            setAuthError('');
          } else {
            setUser(null);
            setAuthError(getSafeErrorMessage(error));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [token, sessionAttempt]);

  useEffect(() => {
    const handleExpiredSession = () => {
      localStorage.removeItem('lfd_token');
      setToken(null);
      setUser(null);
      setAuthError('');
    };
    window.addEventListener('lfd:auth-expired', handleExpiredSession);
    return () => window.removeEventListener('lfd:auth-expired', handleExpiredSession);
  }, []);

  const saveSession = (nextToken, nextUser) => {
    localStorage.setItem('lfd_token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setAuthError('');
    return nextUser;
  };

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password });
    return saveSession(res.data.token, res.data.user);
  };

  const register = async (name, email, password) => {
    const res = await authAPI.register({ name, email, password });
    return saveSession(res.data.token, res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('lfd_token');
    setToken(null);
    setUser(null);
    setAuthError('');
  };

  const updateProfile = async (data) => {
    const res = await authAPI.updateMe(data);
    setUser(res.data.user);
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authError,
        login,
        register,
        updateProfile,
        logout,
        retrySessionCheck: () => {
          setLoading(true);
          setSessionAttempt((attempt) => attempt + 1);
        },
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
