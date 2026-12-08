import React, { createContext, useContext, useEffect, useState } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('lfd_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      if (!token) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const res = await authAPI.me();
        if (active) setUser(res.data.user);
      } catch {
        localStorage.removeItem('lfd_token');
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [token]);

  const saveSession = (nextToken, nextUser) => {
    localStorage.setItem('lfd_token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password });
    return saveSession(res.data.token, res.data.user);
  };

  const register = async (name, email, password) => {
    const res = await authAPI.register({ name, email, password });
    return res.data;
  };

  const verifyOtp = async (email, otp) => {
    const res = await authAPI.verifyOtp({ email, otp });
    return saveSession(res.data.token, res.data.user);
  };

  const resendOtp = async (email) => {
    const res = await authAPI.resendOtp({ email });
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('lfd_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        verifyOtp,
        resendOtp,
        logout,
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
