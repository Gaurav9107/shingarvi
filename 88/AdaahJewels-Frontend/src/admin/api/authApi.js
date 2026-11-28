import axiosInstance from './axiosInstance';
import { setAccessToken as setGlobalToken, getAuthToken as getGlobalToken } from '../../api/authApi';

/**
 * Admin Auth API
 * Uses dedicated admin token storage to prevent conflicts with customer storefront sessions.
 */

let _adminToken = (() => {
  try {
    return localStorage.getItem('adminToken') || null;
  } catch {
    return null;
  }
})();

export const setAdminToken = (token) => {
  _adminToken = token;
  try {
    if (token) {
      localStorage.setItem('adminToken', token);
      // Also update global token for legacy shared helpers
      setGlobalToken(token);
    } else {
      localStorage.removeItem('adminToken');
    }
  } catch (_) {}
};

export const getAdminToken = () => {
  if (_adminToken) return _adminToken;
  try {
    const stored = localStorage.getItem('adminToken');
    if (stored) {
      _adminToken = stored;
      return stored;
    }
    // Fallback: check global authToken only if adminUser exists with role 'admin'
    const adminUser = getAdminUser();
    if (adminUser?.role === 'admin') {
      const globalToken = getGlobalToken();
      if (globalToken) {
        _adminToken = globalToken;
        localStorage.setItem('adminToken', globalToken);
        return globalToken;
      }
    }
  } catch (_) {}
  return null;
};

export const getAdminRefreshToken = () => {
  try {
    return localStorage.getItem('adminRefreshToken') || localStorage.getItem('refreshToken') || null;
  } catch {
    return null;
  }
};

export const setAdminRefreshToken = (refreshToken) => {
  try {
    if (refreshToken) {
      localStorage.setItem('adminRefreshToken', refreshToken);
    } else {
      localStorage.removeItem('adminRefreshToken');
    }
  } catch (_) {}
};

export const getAdminUser = () => {
  try {
    const raw = localStorage.getItem('adminUser');
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
};

export const setAdminUser = (user) => {
  try {
    if (user) {
      localStorage.setItem('adminUser', JSON.stringify(user));
    } else {
      localStorage.removeItem('adminUser');
    }
  } catch (_) {}
};

export const isAdminAuthenticated = () => {
  const token = getAdminToken();
  const user = getAdminUser();
  // Valid token AND verified admin role are required
  return Boolean(token && user && user.role === 'admin');
};

const extractAuthPayload = (responseData) => {
  const inner = responseData?.data && typeof responseData.data === 'object' ? responseData.data : responseData;
  const token = inner?.accessToken || inner?.token;
  const user = inner?.user;
  const refreshToken = inner?.refreshToken || responseData?.refreshToken;
  return { token, user, refreshToken };
};

export const loginAdmin = async (email, password) => {
  const response = await axiosInstance.post('/auth/login', { emailOrPhone: email, password });
  const { token, user, refreshToken } = extractAuthPayload(response.data);

  if (!token) {
    throw new Error(response.data?.message || 'No token returned from server');
  }

  if (user?.role !== 'admin') {
    adminLogout();
    throw new Error('Access denied: Admin privileges required');
  }

  setAdminToken(token);
  if (refreshToken) setAdminRefreshToken(refreshToken);
  if (user) setAdminUser(user);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('admin:auth-changed', { detail: { isAuthenticated: true, user } }));
  }

  return { success: true, data: response.data, user, token };
};

export const sendOtp = async (email) => {
  const response = await axiosInstance.post('/otp/send', { email, type: 'login' });
  return response.data;
};

export const verifyOtp = async (email, otp) => {
  const response = await axiosInstance.post('/otp/verify', { email, otp, type: 'login' });
  const { token, user, refreshToken } = extractAuthPayload(response.data);

  if (user && user.role !== 'admin') {
    adminLogout();
    throw new Error('Access denied: Admin privileges required');
  }

  if (token) setAdminToken(token);
  if (refreshToken) setAdminRefreshToken(refreshToken);
  if (user) setAdminUser(user);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('admin:auth-changed', { detail: { isAuthenticated: true, user } }));
  }

  return response.data;
};

export const adminLogout = () => {
  setAdminToken(null);
  setAdminRefreshToken(null);
  setAdminUser(null);
  _adminToken = null;

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('admin:auth-changed', { detail: { isAuthenticated: false, user: null } }));
  }
};

export { getAdminToken as getAuthToken };

export default {
  loginAdmin,
  sendOtp,
  verifyOtp,
  adminLogout,
  getAdminUser,
  setAdminUser,
  getAdminToken,
  setAdminToken,
  getAdminRefreshToken,
  setAdminRefreshToken,
  isAdminAuthenticated,
};
