import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Smartphone, Lock, ArrowRight, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { useAuthContext } from '../context/AuthContext';
import { LoadingSpinner } from '../components/states/LoadingState';
import { validateLoginForm } from '../utils/validationUtils';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading: authLoading, error: authError } = useAuthContext();

  const [formData, setFormData] = useState({ phone: location.state?.phone || '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [accountLockedMessage, setAccountLockedMessage] = useState('');
  const [registeredPhoneMessage] = useState(location.state?.registeredPhoneMessage || '');
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => { const n = { ...prev }; delete n[name]; return n; });
    setAccountLockedMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAccountLockedMessage('');
    setErrors({});

    const newErrors = validateLoginForm(formData.phone, formData.password);
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    try {
      const result = await login(formData.phone, formData.password);
      if (result.success) {
        const dest = location.state?.from || (result.user?.role === 'admin' ? '/admin/dashboard' : '/');
        navigate(dest, { replace: true });
      } else {
        if (result.error.includes('locked')) setAccountLockedMessage(result.error);
        else if (result.error.includes('verify')) setErrors({ submit: 'Please verify your email before logging in' });
        else setErrors({ submit: result.error });
      }
    } catch {
      setErrors({ submit: 'An unexpected error occurred. Please try again.' });
    }
  };

  return (
    <div
      className="min-h-screen flex"
      style={{ background: 'var(--color-cream-100)' }}
    >
      {/* ── Left panel — decorative (desktop only) ─────────── */}
      <div
        className="hidden lg:flex lg:w-[46%] xl:w-[50%] relative flex-col items-center justify-center p-12"
        style={{ background: 'var(--color-brand-700)' }}
      >
        {/* Decorative gold lines */}
        <div className="absolute top-8 left-8 right-8 h-px opacity-20" style={{ background: 'var(--color-gold-400)' }} />
        <div className="absolute bottom-8 left-8 right-8 h-px opacity-20" style={{ background: 'var(--color-gold-400)' }} />

        <div className="relative z-10 text-center max-w-sm">
          {/* Wordmark */}
          <div className="flex flex-col items-center mb-10">
            <div
              className="flex items-center justify-center mb-4 rounded-xl overflow-hidden"
              style={{
                width: '64px',
                height: '64px',
                background: '#FFF9F0',
                border: '1px solid #D6AE65',
              }}
            >
              <img src="/images/brand/shingarvi-mark.png" alt="" width="260" height="260" className="w-full h-full object-cover" />
            </div>
            <p
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: '600',
                fontSize: '2rem',
                color: 'white',
                letterSpacing: '0.04em',
              }}
            >
              SHINGARVI
            </p>
            <p
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '0.625rem',
                color: 'var(--color-gold-400)',
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                marginTop: '4px',
              }}
            >
              Luxury Jewellery
            </p>
          </div>

          <h1
            className="mb-5"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: '500',
              fontSize: '2rem',
              color: 'white',
              lineHeight: 1.15,
              letterSpacing: '0.02em',
            }}
          >
            Timeless Luxury.<br />
            <span style={{ color: 'var(--color-gold-300)' }}>Crafted for You.</span>
          </h1>
          <p
            className="leading-relaxed mb-10"
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: '0.9375rem',
              color: 'rgba(255,255,255,0.65)',
              fontWeight: 300,
              lineHeight: 1.75,
            }}
          >
            Sign in to explore our exclusive jewellery collections and manage your orders.
          </p>

          <div className="space-y-3 text-left">
            {[
              { icon: '✦', title: 'Secure Login',    sub: 'Your data is always protected' },
              { icon: '✦', title: 'Exclusive Access', sub: 'Member-only offers and collections' },
              { icon: '✦', title: 'Track Orders',    sub: 'Real-time order status updates' },
            ].map(({ icon, title, sub }) => (
              <div
                key={title}
                className="flex items-center gap-3 p-3.5"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <span style={{ color: 'var(--color-gold-400)', fontSize: '0.7rem' }}>{icon}</span>
                <div>
                  <p
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: '0.8125rem',
                      fontWeight: 500,
                      color: 'white',
                    }}
                  >
                    {title}
                  </p>
                  <p
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: '0.75rem',
                      color: 'rgba(255,255,255,0.50)',
                    }}
                  >
                    {sub}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel — form ──────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        {/* Mobile logo */}
        <div className="flex lg:hidden flex-col items-center mb-8">
            <div
            className="flex items-center justify-center mb-3 rounded-xl overflow-hidden"
            style={{
              width: '52px',
              height: '52px',
              background: '#FFF9F0',
              border: '1px solid #D6AE65',
            }}
          >
            <img src="/images/brand/shingarvi-mark.png" alt="" width="260" height="260" className="w-full h-full object-cover" />
          </div>
          <p
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: '600',
              fontSize: '1.375rem',
              color: 'var(--color-brand-700)',
              letterSpacing: '0.04em',
            }}
          >
            SHINGARVI
          </p>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: '500',
                fontSize: 'clamp(1.5rem, 4vw, 2rem)',
                color: 'var(--color-ink)',
                letterSpacing: '0.02em',
                marginBottom: '0.375rem',
              }}
            >
              Welcome back
            </h2>
            <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--color-ink-muted)' }}>
              Sign in to your SHINGARVI account
            </p>
          </div>

          {registeredPhoneMessage && (
            <div className="flex gap-2.5 p-3.5 rounded-xl mb-5 text-sm" style={{ background: '#FFF8E1', border: '1px solid #F5E199', color: '#7A5800' }}>
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <p>{registeredPhoneMessage}</p>
            </div>
          )}

          {/* Errors */}
          {(authError || errors.submit) && (
            <div className="flex gap-2.5 p-3.5 rounded-xl mb-5 text-sm" style={{ background: '#FBE9E4', border: '1px solid #F5C4B8', color: '#B71C1C' }}>
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <p>{authError || errors.submit}</p>
            </div>
          )}

          {accountLockedMessage && (
            <div className="flex gap-2.5 p-3.5 rounded-xl mb-5 text-sm" style={{ background: '#FFF8E1', border: '1px solid #F5E199', color: '#7A5800' }}>
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Account Locked</p>
                <p className="mt-0.5">{accountLockedMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Mobile */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Smartphone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'var(--color-brand-400)' }} />
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="9876543210"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className="input-premium pl-10"
                  disabled={authLoading}
                  style={errors.emailOrMobile ? { borderColor: 'var(--color-error)' } : {}}
                />
              </div>
              {errors.phone && <p className="mt-1.5 text-xs" style={{ color: 'var(--color-error)' }}>{errors.phone}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'var(--color-brand-400)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="••••••••"
                  className="input-premium pl-10 pr-11"
                  disabled={authLoading}
                  style={errors.password ? { borderColor: 'var(--color-error)' } : {}}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--color-ink-muted)' }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs" style={{ color: 'var(--color-error)' }}>{errors.password}</p>}
            </div>

            {/* Forgot password */}
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-semibold transition-colors hover:opacity-80"
                style={{ color: 'var(--color-brand-600)' }}
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={authLoading}
              className="btn-primary w-full py-3.5 justify-center text-sm mt-2"
            >
              {authLoading ? (
                <><LoadingSpinner size="sm" inline /><span>Signing in…</span></>
              ) : (
                <><span>Sign In</span><ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>
          {/* Divider */}
          <div className="divider-premium my-6" />

          <p className="text-center text-sm" style={{ color: 'var(--color-ink-secondary)' }}>
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold transition-colors hover:opacity-80" style={{ color: 'var(--color-brand-600)' }}>
              Create one here
            </Link>
          </p>
          
          {/* Back to home */}
          <div className="mt-6 text-center">
            <Link
              to="/"
              className="text-xs font-medium transition-colors hover:opacity-70"
              style={{ color: 'var(--color-ink-muted)' }}
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
