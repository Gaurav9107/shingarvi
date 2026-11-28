import { lazy, Suspense, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { AuthProvider } from './context/AuthContext';
import AnnouncementBar from './components/layouts/AnnouncementBar';
import Header from './components/layouts/Header';
import Footer from './components/layouts/Footer';
import MobileBottomNav from './components/layouts/MobileBottomNav';
import CartDrawer from './components/CartDrawer';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import { AdminRouter } from './admin/AdminRouter';
import { AdminThemeProvider } from './admin/context/ThemeContext';
import { AdminAuthProvider } from './admin/context/AdminAuthContext';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';

// Lazy load pages
const Home = lazy(() => import('./pages/Home'));
const ProductList = lazy(() => import('./pages/ProductList'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const EmailVerification = lazy(() => import('./pages/EmailVerification'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const VerifyOTP = lazy(() => import('./pages/VerifyOTP'));
const Profile = lazy(() => import('./pages/Profile'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsAndConditions = lazy(() => import('./pages/TermsAndConditions'));
const ShippingPolicy = lazy(() => import('./pages/ShippingPolicy'));

const AUTH_PATHS = ['/login', '/register', '/email-verification', '/forgot-password', '/verify-otp', '/admin'];
const isAuthPath = (path) => AUTH_PATHS.some(p => path.startsWith(p));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-cream-100)' }}>
    <div className="text-center">
      <div
        className="w-14 h-14 rounded-full animate-spin mx-auto mb-4"
        style={{ border: '3px solid var(--color-brand-100)', borderTopColor: 'var(--color-brand-500)' }}
      />
      <p className="text-sm font-medium" style={{ color: 'var(--color-ink-muted)' }}>Loading…</p>
    </div>
  </div>
);

// Inner app — uses useLocation (must be inside <Router>)
function AppInner() {
  const location = useLocation();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const hideChrome = isAuthPath(location.pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const handleOpenCart = () => setIsCartOpen(true);
    document.addEventListener('openCart', handleOpenCart);
    return () => document.removeEventListener('openCart', handleOpenCart);
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      {!hideChrome && (
        <>
          <AnnouncementBar />
          <Header />
        </>
      )}

      <main className="flex-1 md:pb-0 pb-16">
                {/*
          Admin routes are rendered outside AnimatePresence with a stable wrapper.
          The /admin/* route element stays the same component tree on every admin
          navigation, so AdminAuthProvider (now at App level) is never remounted.
        */}
                <Routes location={location}>
                  {/* ── Admin Routes (outside AnimatePresence — provider is at App level) ── */}
                  <Route
                    path="/admin/*"
                    element={
                      <AdminThemeProvider>
                        <AdminRouter />
                      </AdminThemeProvider>
                    }
                  />

                  {/* ── All other routes wrapped in AnimatePresence ── */}
                  <Route
                    path="*"
                    element={
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={`${location.pathname}${location.search}`}
                          className="route-transition"
                          initial={{ opacity: 0, y: 7 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                        >
                          <Suspense fallback={<PageLoader />}>
                            <Routes location={location}>
                              {/* Public Auth Routes */}
                              <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                              <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                              <Route path="/email-verification" element={<PublicRoute><EmailVerification /></PublicRoute>} />
                              <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                              <Route path="/verify-otp" element={<PublicRoute><VerifyOTP /></PublicRoute>} />

                              {/* Public Pages */}
                              <Route path="/" element={<Home />} />
                              <Route path="/products" element={<ProductList />} />
                              <Route path="/shop" element={<Navigate to="/products" replace />} />
                              <Route path="/product/:id" element={<ProductDetail />} />
                              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                              <Route path="/terms-conditions" element={<TermsAndConditions />} />
                              <Route path="/shipping" element={<ShippingPolicy />} />

                      {/* Protected Routes */}
                      <Route path="/wishlist" element={<ProtectedRoute><Wishlist /></ProtectedRoute>} />
                  <Route path="/cart" element={<ProtectedRoute><CartPage /></ProtectedRoute>} />
                  <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
                  <Route path="/order-confirmation/:orderId" element={<ProtectedRoute><OrderConfirmation /></ProtectedRoute>} />
                  <Route path="/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
            }
          />
      </Routes>
    </main>

      {
    !hideChrome && (
      <>
        <Footer />
        <MobileBottomNav onCartOpen={() => document.dispatchEvent(new CustomEvent('openCart'))} />
        <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
        {/* Floating WhatsApp Button */}
        <a
          href="https://wa.me/917987446068"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="whatsapp-float"
          title="Chat on WhatsApp"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
          </svg>
        </a>
      </>
    )
  }
    </div >
  );
}

function App() {
  return (
    <Router>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          {/*
           * AdminAuthProvider is here at the ROOT — outside all Routes, outside
           * AnimatePresence, outside everything. It is mounted ONCE for the
           * entire app lifetime and NEVER remounts. This is the only way to
           * guarantee isAuthenticated stays true across admin route changes.
           */}
          <AdminAuthProvider>
            <CartProvider>
              <WishlistProvider>
                <AppInner />
              </WishlistProvider>
            </CartProvider>
          </AdminAuthProvider>
        </AuthProvider>
      </MotionConfig>
    </Router>
  );
}

export default App;
