import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorAlert } from '../components/ui/ErrorAlert';

export const AdminLogin = () => {
  const { loginAdminAccount, isLoading, error } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setEmailError('');
    setPasswordError('');
    setSuccessMessage('');

    if (!email.trim()) {
      setEmailError('Email is required');
      return;
    }
    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }
    if (!password.trim()) {
      setPasswordError('Password is required');
      return;
    }

    const result = await loginAdminAccount(email, password);
    if (result.success) {
      setSuccessMessage('Login successful! Redirecting…');
      // AdminPublicRoute will redirect to /admin/dashboard automatically
      // once isAuthenticated becomes true — no manual navigate needed.
    }
  };

  return (
    <div
      className="relative min-h-screen flex items-center justify-center overflow-hidden px-4"
      style={{ background: 'linear-gradient(145deg, #181514 0%, #2D141D 45%, #4A1729 100%)' }}
    >
      {/* Decorative subtle ambient lights */}
      <div className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-15 pointer-events-none"
        style={{ background: '#D6AE65', transform: 'translate(30%, -30%)', filter: 'blur(40px)' }} />
      <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full opacity-20 pointer-events-none"
        style={{ background: '#70243A', transform: 'translate(-30%, 30%)', filter: 'blur(50px)' }} />

      <div
        className="w-full max-w-md rounded-3xl p-8 sm:p-9 relative z-10"
        style={{ background: '#FFFFFF', boxShadow: '0 24px 80px rgba(0,0,0,0.45)', border: '1px solid #ECE5DB' }}
      >
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 overflow-hidden"
            style={{ background: '#FFF9F0', border: '1px solid #D6AE65' }}
          >
            <img src="/images/brand/shingarvi-mark.png" alt="" width="260" height="260" className="w-full h-full object-cover" />
          </div>
          <h1 className="font-display font-bold text-2xl" style={{ color: 'var(--color-ink)' }}>
            SHINGARVI
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-ink-muted)' }}>
            Admin Panel
          </p>
        </div>

        {error && <ErrorAlert message={error} />}

        {successMessage && (
          <div
            className="flex items-center gap-2.5 p-3.5 rounded-xl mb-5 text-sm font-medium"
            style={{ background: '#E8F5EE', border: '1px solid #B2DFCA', color: '#2E7D32' }}
          >
            <CheckCircle className="w-4 h-4 shrink-0" />
            {successMessage}
          </div>
        )}

        <form onSubmit={handleAdminLogin} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>
              Admin Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-brand-400)' }} />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                placeholder="admin@example.com"
                className="input-premium pl-10"
                disabled={isLoading}
                style={emailError ? { borderColor: 'var(--color-error)' } : {}}
              />
            </div>
            {emailError && (
              <div className="flex items-center gap-1.5 mt-2 text-sm" style={{ color: 'var(--color-error)' }}>
                <AlertCircle className="w-3.5 h-3.5" />
                {emailError}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-brand-400)' }} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(''); }}
                placeholder="Enter password"
                className="input-premium pl-10 pr-11"
                disabled={isLoading}
                style={passwordError ? { borderColor: 'var(--color-error)' } : {}}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={isLoading}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded text-gray-500 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <div className="flex items-center gap-1.5 mt-2 text-sm" style={{ color: 'var(--color-error)' }}>
                <AlertCircle className="w-3.5 h-3.5" />
                {passwordError}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-3 justify-center"
          >
            {isLoading ? (
              <>
                <LoadingSpinner size="sm" inline />
                <span>Signing in…</span>
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--color-ink-muted)' }}>
          Use your admin email and password to access the dashboard.
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
