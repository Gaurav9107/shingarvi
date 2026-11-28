import { createContext, useContext, useState, useEffect } from 'react';
import {
  loginAdmin,
  sendOtp,
  verifyOtp,
  adminLogout,
  getAdminUser,
  isAdminAuthenticated,
} from '../api/authApi';

const AdminAuthContext = createContext();

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return context;
};

// Read auth state synchronously at initialization — no async flicker.
const readInitialAuth = () => {
  const isAuth = isAdminAuthenticated();
  if (!isAuth) {
    return { isAuthenticated: false, user: null };
  }
  const userData = getAdminUser();
  if (!userData || userData.role !== 'admin') {
    adminLogout();
    return { isAuthenticated: false, user: null };
  }
  return { isAuthenticated: true, user: userData };
};

export const AdminAuthProvider = ({ children }) => {
  const [{ isAuthenticated, user }, setAuth] = useState(readInitialAuth);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');

  // Sync state if auth changes from axios interceptors or other tabs
  useEffect(() => {
    const handleAuthChange = (e) => {
      const detail = e.detail || {};
      setAuth({
        isAuthenticated: Boolean(detail.isAuthenticated),
        user: detail.user || null,
      });
    };

    window.addEventListener('admin:auth-changed', handleAuthChange);
    return () => window.removeEventListener('admin:auth-changed', handleAuthChange);
  }, []);

  const loginAdminAccount = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await loginAdmin(email, password);
      const userData = response?.user;

      if (!userData) {
        throw new Error('No user data returned from server');
      }
      if (userData.role !== 'admin') {
        adminLogout();
        throw new Error('Access denied: Admin credentials required');
      }

      setAuth({ isAuthenticated: true, user: userData });
      setOtpSent(false);
      setOtpEmail('');
      return { success: true, user: userData };
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to login admin';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  };

  const sendOTPEmail = async (email) => {
    setIsLoading(true);
    setError(null);
    try {
      await sendOtp(email);
      setOtpSent(true);
      setOtpEmail(email);
      return { success: true };
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to send OTP';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOTPCode = async (email, otp) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await verifyOtp(email, otp);
      const userData = response?.user;
      setAuth({ isAuthenticated: true, user: userData });
      setOtpSent(false);
      setOtpEmail('');
      return { success: true, user: userData };
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to verify OTP';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    adminLogout();
    setAuth({ isAuthenticated: false, user: null });
    setOtpSent(false);
    setOtpEmail('');
  };

  const value = {
    user,
    isLoading,
    error,
    isAuthenticated,
    isInitializing: false,
    otpSent,
    otpEmail,
    loginAdminAccount,
    sendOTPEmail,
    verifyOTPCode,
    logout,
  };

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export default AdminAuthContext;
