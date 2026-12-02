import axios from 'axios';
import { clearAdminSession, getStoredAdminToken, isAdminTokenExpired } from './adminSession';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL
});

function isAdminApiRequest(url = '') {
  return String(url).startsWith('/api/admin')
    || String(url).startsWith('/api/assessments')
    || String(url).startsWith('/api/papers');
}

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = getStoredAdminToken();
    if (token) {
      if (isAdminTokenExpired(token) && isAdminApiRequest(config.url)) {
        clearAdminSession();
        return Promise.reject(new axios.CanceledError('Admin session expired'));
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== 'undefined'
      && error?.response?.status === 401
      && isAdminApiRequest(error?.config?.url)
    ) {
      const requestToken = String(error?.config?.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
      const currentToken = getStoredAdminToken();
      if (requestToken && currentToken && requestToken !== currentToken) {
        window.location.replace('/admin/login?session=replaced');
      } else {
        clearAdminSession();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
