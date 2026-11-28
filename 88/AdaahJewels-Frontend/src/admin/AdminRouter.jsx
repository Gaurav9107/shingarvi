import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import { useAdminAuth } from './context/AdminAuthContext';

const Dashboard    = lazy(() => import('./pages/Dashboard'));
const Products     = lazy(() => import('./pages/Products'));
const Categories   = lazy(() => import('./pages/Categories'));
const Orders       = lazy(() => import('./pages/Orders'));
const Customers    = lazy(() => import('./pages/Customers'));
const Coupons      = lazy(() => import('./pages/Coupons'));
const Banners      = lazy(() => import('./pages/Banners'));
const Testimonials = lazy(() => import('./pages/Testimonials'));
const Reports      = lazy(() => import('./pages/Reports'));
const AdminLogin   = lazy(() => import('./pages/AdminLogin'));
const AdminVerifyOTP = lazy(() => import('./pages/AdminVerifyOTP'));

// Non-jarring, stable in-layout page loader for protected admin pages
const AdminContentLoader = () => (
  <div className="flex flex-col items-center justify-center min-h-[420px] gap-3">
    <div className="w-10 h-10 border-3 border-[#E8E0D5] border-t-[#70243A] rounded-full animate-spin" />
    <p className="text-xs uppercase tracking-widest font-semibold text-[#776C65]">Loading module...</p>
  </div>
);

// Fallback for public auth screens (login, verify-otp)
const AuthScreenLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#1A1716]">
    <div className="w-10 h-10 border-3 border-[#D6AE65]/30 border-t-[#D6AE65] rounded-full animate-spin" />
  </div>
);

// Redirects to /admin/login if not authenticated or not admin
const AdminProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useAdminAuth();
  if (!isAuthenticated || user?.role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
};

// Redirects to /admin/dashboard if already authenticated as admin
const AdminPublicRoute = ({ children }) => {
  const { isAuthenticated, user } = useAdminAuth();
  if (isAuthenticated && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return children;
};

const guard = (Component) => (
  <AdminProtectedRoute>
    <Suspense fallback={<AdminLayout><AdminContentLoader /></AdminLayout>}>
      <Component />
    </Suspense>
  </AdminProtectedRoute>
);

const Soon = ({ title }) => (
  <AdminLayout>
    <div className="p-8 bg-white rounded-2xl border border-[#ECE5DB] shadow-sm max-w-4xl">
      <h1 className="text-2xl font-display font-bold text-[#1E1B1A]">{title}</h1>
      <p className="text-sm text-[#776C65] mt-2">This management module is coming soon.</p>
    </div>
  </AdminLayout>
);

export const AdminRouter = () => (
  <Routes>
    {/* Public admin routes */}
    <Route
      path="login"
      element={
        <AdminPublicRoute>
          <Suspense fallback={<AuthScreenLoader />}>
            <AdminLogin />
          </Suspense>
        </AdminPublicRoute>
      }
    />
    <Route
      path="verify-otp"
      element={
        <AdminPublicRoute>
          <Suspense fallback={<AuthScreenLoader />}>
            <AdminVerifyOTP />
          </Suspense>
        </AdminPublicRoute>
      }
    />

    {/* Protected admin routes */}
    <Route path="dashboard"    element={guard(Dashboard)} />
    <Route path="products"     element={guard(Products)} />
    <Route path="categories"   element={guard(Categories)} />
    <Route path="orders"       element={guard(Orders)} />
    <Route path="customers"    element={guard(Customers)} />
    <Route path="coupons"      element={guard(Coupons)} />
    <Route path="banners"      element={guard(Banners)} />
    <Route path="testimonials" element={guard(Testimonials)} />
    <Route path="reports"      element={guard(Reports)} />
    <Route path="inventory"    element={guard(() => <Soon title="Inventory" />)} />
    <Route path="settings"     element={guard(() => <Soon title="Settings" />)} />

    {/* Fallback routes */}
    <Route index element={<Navigate to="dashboard" replace />} />
    <Route path="*" element={<Navigate to="dashboard" replace />} />
  </Routes>
);

export default AdminRouter;
