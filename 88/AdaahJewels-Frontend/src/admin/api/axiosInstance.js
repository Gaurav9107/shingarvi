import axios from 'axios';
import { getAdminToken, setAdminToken, getAdminRefreshToken, adminLogout } from './authApi';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const axiosInstance = axios.create({
  baseURL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Request interceptor: attach admin bearer token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = getAdminToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle 401 token refresh & 403 forbidden cleanly
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const errorData = error.response?.data;

    // Handle 401 Unauthorized (attempt token refresh)
    if (status === 401 && !originalRequest._retry) {
      const isExpired = errorData?.code === 'TOKEN_EXPIRED' ||
        /expired/i.test(errorData?.message || '') ||
        /jwt/i.test(errorData?.message || '');

      const refreshToken = getAdminRefreshToken();

      if (isExpired && refreshToken) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then((token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return axiosInstance(originalRequest);
            })
            .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const { data } = await axios.post(`${baseURL}/auth/refresh-token`, {
            refreshToken,
          });

          const newAccessToken = data?.accessToken || data?.token;
          if (newAccessToken) {
            setAdminToken(newAccessToken);
            processQueue(null, newAccessToken);
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return axiosInstance(originalRequest);
          }
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          adminLogout();
          if (
            typeof window !== 'undefined' &&
            window.location.pathname.startsWith('/admin') &&
            !window.location.pathname.includes('/admin/login')
          ) {
            window.location.href = '/admin/login';
          }
          return Promise.reject(refreshErr);
        } finally {
          isRefreshing = false;
        }
      }

      // If cannot refresh or refresh not applicable, clean logout
      adminLogout();
      if (
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/admin') &&
        !window.location.pathname.includes('/admin/login')
      ) {
        window.location.href = '/admin/login';
      }
      return Promise.reject(error);
    }

    // Handle 403 Forbidden: user has insufficient permissions (e.g. role is not admin)
    if (status === 403) {
      console.warn('Admin 403 Forbidden: Insufficient permissions.');
      adminLogout();
      if (
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/admin') &&
        !window.location.pathname.includes('/admin/login')
      ) {
        window.location.href = '/admin/login';
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
