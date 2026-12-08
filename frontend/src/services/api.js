import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lfd_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!['/login', '/register', '/'].includes(currentPath)) {
        localStorage.removeItem('lfd_token');
      }
    }
    return Promise.reject(error);
  }
);

export const resolveImageUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  return `${API_BASE}${url}`;
};

export const authAPI = {
  getConfig: () => api.get('/auth/config'),
  register: (data) => api.post('/auth/register', data),
  verifyOtp: (data) => api.post('/auth/verify-otp', data),
  resendOtp: (data) => api.post('/auth/resend-otp', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

export const itemsAPI = {
  getPublicStats: () => api.get('/items/stats/public'),
  getAll: (params) => api.get('/items', { params }),
  getMyReports: () => api.get('/items/my-reports'),
  getById: (id) => api.get(`/items/${id}`),
  createLost: (formData) =>
    api.post('/items/lost', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  createFound: (formData) =>
    api.post('/items/found', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export const matchesAPI = {
  getAll: () => api.get('/matches'),
  getById: (id) => api.get(`/matches/${id}`),
  initiateVerification: (id) => api.post(`/matches/${id}/verify`),
};

export const verificationAPI = {
  getByMatch: (matchId) => api.get(`/verification/${matchId}`),
  submitAnswers: (matchId, answers) => api.post(`/verification/${matchId}/submit`, { answers }),
};

export const notificationsAPI = {
  getAll: () => api.get('/notifications'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const recoveryAPI = {
  schedule: (matchId, payload) => api.post(`/recovery/${matchId}/schedule`, payload),
  confirm: (matchId, payload = {}) => api.patch(`/recovery/${matchId}/confirm`, payload),
};

export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getReports: (params) => api.get('/admin/reports', { params }),
  getAgentLogs: (params) => api.get('/admin/agent-logs', { params }),
  updateMatchStatus: (id, payload) => api.patch(`/admin/matches/${id}/status`, payload),
};

export default api;
