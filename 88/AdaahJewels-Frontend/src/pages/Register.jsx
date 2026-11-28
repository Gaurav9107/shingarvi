import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Lock, Mail, Smartphone, User, Eye, EyeOff } from 'lucide-react';
import { useAuthContext } from '../context/AuthContext';
import PasswordStrengthMeter from '../components/auth/PasswordStrengthMeter';
import { LoadingSpinner } from '../components/states/LoadingState';
import { validatePassword } from '../utils/validationUtils';
import { formatMobileNumber } from '../utils/formatterUtils';
import { registrationService } from '../api/backendServices';

let msg91SdkLoadPromise;

const ensureMsg91Sdk = () => {
  if (window.initSendOTP) return Promise.resolve();
  if (msg91SdkLoadPromise) return msg91SdkLoadPromise;
  msg91SdkLoadPromise = new Promise((resolve, reject) => {
    let script = document.getElementById('msg91-otp-provider');
    let timeoutId;
    const cleanup = () => {
      clearTimeout(timeoutId);
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
    };
    const handleLoad = () => {
      cleanup();
      if (typeof window.initSendOTP === 'function') resolve();
      else reject(new Error('MSG91 provider loaded without its initialization method.'));
    };
    const handleError = () => {
      cleanup();
      reject(new Error('Could not load MSG91 verification. Check the browser network or content blocker and try again.'));
    };
    if (!script) {
      script = document.createElement('script');
      script.id = 'msg91-otp-provider';
      script.src = 'https://verify.msg91.com/otp-provider.js';
      script.async = true;
    }
    if (typeof window.initSendOTP === 'function') {
      resolve();
      return;
    }
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out loading MSG91 verification. Check the browser network or content blocker and try again.'));
    }, 15000);
    if (!script.isConnected) document.head.appendChild(script);
    else if (script.dataset.msg91Loaded === 'true') handleLoad();
    script.addEventListener('load', () => { script.dataset.msg91Loaded = 'true'; }, { once: true });
  }).catch((error) => {
    msg91SdkLoadPromise = null;
    throw error;
  });
  return msg91SdkLoadPromise;
};

const getMsg91AccessToken = (response) => {
  if (typeof response === 'string') return response;
  const candidates = [
    response?.accessToken, response?.access_token, response?.['access-token'], response?.token,
    response?.data?.accessToken, response?.data?.access_token, response?.data?.['access-token'], response?.data?.token,
    response?.data?.message, response?.message,
  ];
  return candidates.find((candidate) => typeof candidate === 'string' && candidate.split('.').length === 3) || '';
};

const getMsg91RequestId = (response) => response?.reqId || response?.req_id || response?.requestId
  || response?.data?.reqId || response?.data?.req_id || response?.data?.requestId
  || (String(response?.type).toLowerCase() === 'success' && typeof response?.message === 'string' ? response.message : '')
  || (String(response?.data?.type).toLowerCase() === 'success' && typeof response?.data?.message === 'string' ? response.data.message : '');

const getMsg91FailureMessage = (failure, fallback) => {
  if (typeof failure === 'string' && failure.trim()) return failure.trim();
  const message = [
    failure?.message,
    failure?.description,
    failure?.error_description,
    failure?.data?.message,
    typeof failure?.error === 'string' ? failure.error : '',
    Array.isArray(failure?.errors) ? failure.errors.join(', ') : '',
  ].find((value) => typeof value === 'string' && value.trim());
  const code = failure?.code || failure?.data?.code;
  if (message) return code ? `${message.trim()} (MSG91 code: ${code})` : message.trim();
  if (code) return `MSG91 request failed (code: ${code})`;
  return fallback;
};

const Register = () => {
  const navigate = useNavigate();
  const { registerNewUser, isLoading } = useAuthContext();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [details, setDetails] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => (
    !import.meta.env.VITE_MSG91_WIDGET_ID || !import.meta.env.VITE_MSG91_TOKEN_AUTH
      ? 'MSG91 OTP Widget Token is missing. Add the widget-specific token from your MSG91 OTP Widget settings to VITE_MSG91_TOKEN_AUTH.'
      : ''
  ));
  const [busy, setBusy] = useState(false);
  const [widgetInitialized, setWidgetInitialized] = useState(false);
  const reqIdRef = useRef('');
  const widgetInitPromiseRef = useRef(null);
  const widgetInitializationErrorRef = useRef('');

  useEffect(() => {
    let active = true;
    const widgetId = import.meta.env.VITE_MSG91_WIDGET_ID;
    const tokenAuth = import.meta.env.VITE_MSG91_TOKEN_AUTH;

    if (!widgetId || !tokenAuth) {
      return () => { active = false; };
    }

    if (!widgetInitPromiseRef.current) {
      widgetInitPromiseRef.current = (async () => {
        await ensureMsg91Sdk();
        const captchaContainer = document.getElementById('msg91-registration-captcha');
        if (!captchaContainer) throw new Error('MSG91 CAPTCHA container is missing from the registration page.');

        window.initSendOTP({
          widgetId,
          tokenAuth,
          exposeMethods: true,
          captchaRenderId: 'msg91-registration-captcha',
          success: () => {},
          failure: (failure) => {
            widgetInitializationErrorRef.current = getMsg91FailureMessage(failure, 'MSG91 widget initialization failed.');
            if (active) setError(widgetInitializationErrorRef.current);
          },
        });

        for (let attempt = 0; attempt < 100; attempt += 1) {
          if (widgetInitializationErrorRef.current) throw new Error(widgetInitializationErrorRef.current);
          const methodsReady = typeof window.sendOtp === 'function'
            && typeof window.isCaptchaVerified === 'function';
          const captchaRendered = captchaContainer.childElementCount > 0;
          if (methodsReady && captchaRendered) return;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        throw new Error('MSG91 CAPTCHA did not render. Check the widget configuration and browser network errors.');
      })();
    }

    widgetInitPromiseRef.current
      .then(() => { if (active) setWidgetInitialized(true); })
      .catch((failure) => { if (active) setError(failure.message || 'MSG91 widget initialization failed.'); });

    return () => { active = false; };
  }, []);

  const sendOtp = async (event) => {
    event.preventDefault();
    setError('');
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit Indian mobile number');
      return;
    }
    setBusy(true);
    try {
      if (!widgetInitialized) throw new Error('MSG91 CAPTCHA is still loading. Please wait and try again.');
      if (typeof window.isCaptchaVerified !== 'function' || window.isCaptchaVerified() !== true) {
        setError('Complete the CAPTCHA above, then click Send OTP again.');
        return;
      }
      // Query MongoDB first. No MSG91 code runs for a number already registered.
      await registrationService.checkMobile(phone);
      const identifier = `91${phone}`;
      await new Promise((resolve, reject) => {
        window.sendOtp(identifier, (response) => {
          // MSG91's Web SDK returns the Send OTP request ID in `message`.
          reqIdRef.current = getMsg91RequestId(response);
          if (!reqIdRef.current) {
            reject(new Error('MSG91 did not return an OTP request ID. Please try again.'));
            return;
          }
          resolve();
        }, (failure) => reject(new Error(getMsg91FailureMessage(failure, 'Could not send OTP. Please try again.'))));
      });
      setStep('otp');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Could not send OTP. Please try again.';
      if (err.response?.status === 409) {
        navigate('/login', { replace: true, state: { registeredPhoneMessage: message, phone } });
        return;
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP sent to your mobile number');
      return;
    }
    setBusy(true);
    try {
      if (typeof window.verifyOtp !== 'function' || !reqIdRef.current) {
        throw new Error('MSG91 verification is not ready. Request a new OTP.');
      }
      const accessToken = await new Promise((resolve, reject) => {
        window.verifyOtp(otp, (response) => {
          const token = getMsg91AccessToken(response);
          if (!token) {
            reject(new Error('MSG91 verification did not return an access token. Please try again.'));
            return;
          }
          resolve(token);
        }, (failure) => reject(new Error(getMsg91FailureMessage(failure, 'Invalid or expired OTP'))), reqIdRef.current);
      });
      const result = await registrationService.verifyMobileToken(phone, accessToken);
      setRegistrationToken(result.registrationToken);
      setStep('details');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'OTP verification failed. Please try again.';
      const msg91Code = err.response?.data?.msg91Code;
      if (String(err.code || err.data?.code || '').trim() === '703' || /already verified/i.test(message)) {
        setError('This OTP was already verified. Please resend a fresh OTP, then verify it.');
        return;
      }
      if (err.response?.status === 409) {
        navigate('/login', { replace: true, state: { registeredPhoneMessage: message, phone } });
        return;
      }
      setError(msg91Code ? `${message} (MSG91 response code: ${msg91Code})` : message);
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    setError('');
    if (typeof window.retryOtp !== 'function' || !reqIdRef.current) {
      setError('MSG91 resend is not ready. Please request a new OTP.');
      return;
    }
    setBusy(true);
    try {
      await new Promise((resolve, reject) => {
        // null uses the WhatsApp primary channel configured for this widget.
        window.retryOtp(null, (response) => {
          const newReqId = getMsg91RequestId(response);
          if (newReqId) reqIdRef.current = newReqId;
          setOtp('');
          resolve(response);
        }, reject, reqIdRef.current);
      });
    } catch (failure) {
      setError(getMsg91FailureMessage(failure, 'Could not resend OTP. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const createAccount = async (event) => {
    event.preventDefault();
    setError('');
    if (!details.firstName.trim()) return setError('Enter your name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) return setError('Enter a valid email address');
    if (!validatePassword(details.password)) return setError('Choose a stronger password');

    const result = await registerNewUser(
      details.email.trim(), details.password, phone,
      details.firstName.trim(), details.lastName.trim(), registrationToken
    );
    if (!result.success) {
      if (result.error?.toLowerCase().includes('already registered')) {
        navigate('/login', { replace: true, state: { registeredPhoneMessage: result.error, phone } });
        return;
      }
      setError(result.error || 'Account creation failed. Please try again.');
      return;
    }
    navigate('/', { replace: true });
  };

  const handlePhoneChange = (event) => {
    const rawValue = event.target.value.trim();
    let digits = rawValue.replace(/\D/g, '');
    if (rawValue.startsWith('+91') || rawValue.startsWith('0091')) digits = digits.slice(-10);
    setPhone(digits.slice(0, 10));
  };
  const passwordStrong = validatePassword(details.password);

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--color-cream-100)' }}>
      <aside className="hidden lg:flex lg:w-[44%] relative flex-col items-center justify-center p-12"
        style={{ background: 'linear-gradient(150deg, var(--color-brand-900) 0%, var(--color-brand-700) 55%, var(--color-brand-500) 100%)' }}>
        <div className="relative z-10 text-center max-w-sm">
          <img src="/images/brand/shingarvi-lockup.png" alt="SHINGARVI" className="mx-auto mb-8 rounded-2xl"
            style={{ height: '80px', width: 'auto', objectFit: 'contain' }} />
          <h1 className="font-display font-black text-3xl xl:text-4xl leading-tight mb-4" style={{ color: 'white' }}>Join SHINGARVI</h1>
          <p className="text-base leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)' }}>
            Create your account and discover timeless jewellery crafted with love in India.
          </p>
        </div>
      </aside>

      <main className="flex-1 flex flex-col items-center justify-start px-5 py-10 sm:px-10 overflow-y-auto">
        <div className="flex lg:hidden flex-col items-center mb-7">
          <img src="/images/brand/shingarvi-lockup.png" alt="SHINGARVI" style={{ height: '48px', width: 'auto', objectFit: 'contain' }} />
        </div>
        <section className="w-full max-w-md my-auto">
          <div className="mb-6">
            <h2 className="font-display font-bold text-2xl sm:text-3xl mb-1" style={{ color: 'var(--color-ink)' }}>
              {step === 'phone' ? 'Create Account' : step === 'otp' ? 'Verify Mobile Number' : 'Your Details'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
              {step === 'phone' ? 'Start with your mobile number' : step === 'otp' ? `Enter the OTP sent to ${formatMobileNumber(phone)}` : 'Add your name, email, and password'}
            </p>
          </div>

          {error && <div role="alert" className="flex gap-2.5 p-3.5 rounded-xl mb-4 text-sm"
            style={{ background: '#FBE9E4', border: '1px solid #F5C4B8', color: '#B71C1C' }}>
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" /><p>{error}</p>
          </div>}

          {step === 'phone' && <form onSubmit={sendOtp} className="space-y-4">
            <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Smartphone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'var(--color-brand-400)' }} />
              <span className="absolute left-10 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--color-ink-secondary)' }}>+91</span>
              <input autoFocus type="tel" inputMode="numeric" autoComplete="tel-national" value={formatMobileNumber(phone)}
                onChange={handlePhoneChange} placeholder="9876 543 210" maxLength={12} disabled={busy}
                className="input-premium pl-[4.25rem]" />
            </div>
            <div id="msg91-registration-captcha" className="flex justify-center" />
            {widgetInitialized && <p className="text-xs text-center" style={{ color: 'var(--color-ink-muted)' }}>
              Complete the CAPTCHA above, then click Send OTP.
            </p>}
            <button type="submit" disabled={busy || !widgetInitialized} className="btn-primary w-full py-3.5 justify-center text-sm">
              {busy ? <><LoadingSpinner size="sm" inline /><span>Sending OTP…</span></> : !widgetInitialized ? <>Loading CAPTCHA…</> : <>Send OTP <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>}

          {step === 'otp' && <form onSubmit={verifyOtp} className="space-y-4">
            <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-ink-secondary)' }}>6-Digit OTP</label>
            <input autoFocus type="text" inputMode="numeric" autoComplete="one-time-code" value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter OTP" maxLength={6} disabled={busy} className="input-premium text-center tracking-[0.4em]" />
            <button type="submit" disabled={busy || otp.length !== 6} className="btn-primary w-full py-3.5 justify-center text-sm">
              {busy ? <><LoadingSpinner size="sm" inline /><span>Verifying…</span></> : <>Verify OTP <ArrowRight className="w-4 h-4" /></>}
            </button>
            <button type="button" onClick={resendOtp} disabled={busy} className="w-full text-sm" style={{ color: 'var(--color-brand-600)' }}>
              Resend OTP
            </button>
            <button type="button" onClick={() => { setStep('phone'); setOtp(''); setError(''); }} className="w-full text-sm flex items-center justify-center gap-2" style={{ color: 'var(--color-brand-600)' }}>
              <ArrowLeft className="w-4 h-4" /> Change mobile number
            </button>
          </form>}

          {step === 'details' && <form onSubmit={createAccount} className="space-y-4">
            <p className="text-sm rounded-lg p-3" style={{ background: '#E8F5EE', color: '#2E7D32' }}>
              Mobile number verified: {formatMobileNumber(phone)}
            </p>
            <Field label="Name" icon={<User className="w-4 h-4" />}>
              <input autoFocus value={details.firstName} onChange={(e) => setDetails((d) => ({ ...d, firstName: e.target.value }))}
                placeholder="Your name" disabled={isLoading} className="input-premium pl-10" />
            </Field>
            <Field label="Last Name (optional)" icon={<User className="w-4 h-4" />}>
              <input value={details.lastName} onChange={(e) => setDetails((d) => ({ ...d, lastName: e.target.value }))}
                placeholder="Last name" disabled={isLoading} className="input-premium pl-10" />
            </Field>
            <Field label="Email Address" icon={<Mail className="w-4 h-4" />}>
              <input type="email" value={details.email} onChange={(e) => setDetails((d) => ({ ...d, email: e.target.value }))}
                placeholder="you@example.com" disabled={isLoading} className="input-premium pl-10" />
            </Field>
            <Field label="Password" icon={<Lock className="w-4 h-4" />}>
              <input type={showPassword ? 'text' : 'password'} value={details.password}
                onChange={(e) => setDetails((d) => ({ ...d, password: e.target.value }))}
                placeholder="Create a strong password" disabled={isLoading} className="input-premium pl-10 pr-11" />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-ink-muted)' }}
                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </Field>
            {details.password && <PasswordStrengthMeter password={details.password} showRequirements />}
            <button type="submit" disabled={isLoading || !passwordStrong} className="btn-primary w-full py-3.5 justify-center text-sm">
              {isLoading ? <><LoadingSpinner size="sm" inline /><span>Creating account…</span></> : <>Create Account <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>}

          <div className="divider-premium my-5" />
          <p className="text-center text-sm" style={{ color: 'var(--color-ink-secondary)' }}>
            Already have an account? <Link to="/login" className="font-semibold hover:opacity-80" style={{ color: 'var(--color-brand-600)' }}>Sign in here</Link>
          </p>
          <div className="mt-4 text-center"><Link to="/" className="text-xs font-medium hover:opacity-70" style={{ color: 'var(--color-ink-muted)' }}>← Back to Home</Link></div>
        </section>
      </main>
    </div>
  );
};

const Field = ({ label, icon, children }) => <div>
  <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--color-ink-secondary)' }}>{label}</label>
  <div className="relative">
    <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--color-brand-400)' }}>{icon}</span>
    {children}
  </div>
</div>;

export default Register;
