import axios from 'axios';

export const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://lostandfound-bek2.onrender.com'
).replace(/\/+$/, '');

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
  register: (data) => api.post('/auth/register', data),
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
  flag: (id, reason) => api.post(`/items/${id}/flag`, { reason }),
};

export const matchesAPI = {
  getAll: () => api.get('/matches'),
  getById: (id) => api.get(`/matches/${id}`),
  initiateVerification: (id) => api.post(`/matches/${id}/verify`),
  reject: (id) => api.post(`/matches/${id}/reject`),
  submitDispute: (id, payload) => api.post(`/matches/${id}/dispute`, payload),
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
  getAttention: () => api.get('/admin/attention'),
  getReports: (params) => api.get('/admin/reports', { params }),
  removeReport: (id, reason) => api.patch(`/admin/reports/${id}/remove`, { reason }),
  dismissFlag: (id, reason) => api.patch(`/admin/reports/${id}/dismiss-flag`, { reason }),
  getUsers: () => api.get('/admin/users'),
  suspendUser: (id, reason) => api.patch(`/admin/users/${id}/suspend`, { reason }),
  reactivateUser: (id, reason) => api.patch(`/admin/users/${id}/reactivate`, { reason }),
  getDisputes: (params) => api.get('/admin/disputes', { params }),
  resolveDispute: (id, payload) => api.patch(`/admin/disputes/${id}/resolve`, payload),
  getAgentLogs: (params) => api.get('/admin/agent-logs', { params }),
  getActivityLogs: () => api.get('/admin/activity-logs'),
  updateMatchStatus: (id, payload) => api.patch(`/admin/matches/${id}/status`, payload),
};

export const chatbotAPI = {
  sendMessage: (message, history = []) => api.post('/chatbot/message', { message, history }),
};

export default api;
