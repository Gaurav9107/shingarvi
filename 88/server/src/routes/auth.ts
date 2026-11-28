import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../types';
import * as userRepo from '../repositories/user.repository';
import { sendOTPEmail } from '../services/emailService';
import { verifyMsg91AccessToken } from '../services/msg91Service';

const router = express.Router();
const RESET_OTP_TTL_MS = 5 * 60 * 1000;
const RETIRED_ADMIN_EMAIL = 'admin@adaahjewels.com';
const RESET_EMAIL_COOLDOWN_MS = 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

// ── Helpers ──────────────────────────────────────────────────────────────────

const generateAccessToken = (userId: string | number) =>
  jwt.sign({ userId: String(userId) }, process.env.JWT_SECRET || '', { expiresIn: '2h' });

const generateRefreshToken = (userId: string | number) =>
  jwt.sign(
    { userId: String(userId) },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || '',
    { expiresIn: '7d' }
  );

const toPublicUser = (user: userRepo.DBUser) => ({
  id: user.id,
  _id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
});

const normalizeEmail = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
};

const getResetOTPHash = (email: string, otp: string): string => {
  const secret = process.env.JWT_SECRET || process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_SECRET or JWT_REFRESH_SECRET must be configured');
  return crypto.createHmac('sha256', secret).update(`${email}:${otp}`).digest('hex');
};

const checkRateLimit = (key: string, limit: number, windowMs: number): number => {
  const now = Date.now();
  let bucket = rateLimitBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateLimitBuckets.set(key, bucket);
  }
  if (bucket.count >= limit) return bucket.resetAt - now;
  bucket.count += 1;

  if (rateLimitBuckets.size > 5000) {
    for (const [bucketKey, value] of rateLimitBuckets) {
      if (value.resetAt <= now) rateLimitBuckets.delete(bucketKey);
    }
  }
  return 0;
};

const rateLimitKey = (kind: string, value: string): string =>
  `${kind}:${crypto.createHash('sha256').update(value).digest('hex')}`;

const applyResetRateLimits = (
  req: express.Request,
  res: express.Response,
  email: string,
  purpose: 'send' | 'verify'
): boolean => {
  const limits = purpose === 'send'
    ? [
        [rateLimitKey('reset-send-ip', req.ip || 'unknown'), 10, RATE_LIMIT_WINDOW_MS],
        [rateLimitKey('reset-send-email', email), 5, RATE_LIMIT_WINDOW_MS],
        [rateLimitKey('reset-send-cooldown', email), 1, RESET_EMAIL_COOLDOWN_MS],
      ] as const
    : [
        [rateLimitKey('reset-verify-ip', req.ip || 'unknown'), 30, RATE_LIMIT_WINDOW_MS],
        [rateLimitKey('reset-verify-email', email), 5, RATE_LIMIT_WINDOW_MS],
      ] as const;

  for (const [key, limit, windowMs] of limits) {
    const retryAfterMs = checkRateLimit(key, limit, windowMs);
    if (retryAfterMs > 0) {
      const retryAfter = Math.ceil(retryAfterMs / 1000);
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({ message: `Please try again in ${retryAfter} seconds` });
      return false;
    }
  }
  return true;
};

const normalizeIndianMobile = (value: unknown): string | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  let digits = String(value).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
};

const registeredMobileMessage = 'This mobile number is already registered. Please login using your password.';

// Check MongoDB before the browser initializes MSG91 or requests an OTP.
router.post('/registration/check-mobile', async (req, res) => {
  const phone = normalizeIndianMobile(req.body?.phone);
  if (!phone) return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number' });
  try {
    if (await userRepo.getUserByPhone(phone)) {
      return res.status(409).json({ code: 'MOBILE_ALREADY_REGISTERED', message: registeredMobileMessage });
    }
    const retryAfterMs = checkRateLimit(rateLimitKey('registration-check-ip', req.ip || 'unknown'), 20, RATE_LIMIT_WINDOW_MS);
    if (retryAfterMs > 0) {
      res.set('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
      return res.status(429).json({ message: 'Please wait before trying again' });
    }
    return res.json({ available: true, phone });
  } catch (error) {
    console.error('Registration mobile check error:', error);
    return res.status(500).json({ message: 'Could not check this mobile number' });
  }
});

router.post('/registration/otp/verify-token', async (req, res) => {
  const phone = normalizeIndianMobile(req.body?.phone);
  const accessToken = req.body?.accessToken;
  if (!phone || typeof accessToken !== 'string' || accessToken.length < 20 || accessToken.length > 4096) {
    return res.status(400).json({ message: 'A valid mobile number and MSG91 access token are required' });
  }
  try {
    if (await userRepo.getUserByPhone(phone)) {
      return res.status(409).json({ code: 'MOBILE_ALREADY_REGISTERED', message: registeredMobileMessage });
    }
    const limits = [
      [rateLimitKey('registration-verify-ip', req.ip || 'unknown'), 30, RATE_LIMIT_WINDOW_MS],
      [rateLimitKey('registration-verify-phone', phone), 5, 10 * 60 * 1000],
    ] as const;
    for (const [key, limit, windowMs] of limits) {
      const retryAfterMs = checkRateLimit(key, limit, windowMs);
      if (retryAfterMs > 0) {
        res.set('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
        return res.status(429).json({ message: 'Too many verification attempts. Please try again later.' });
      }
    }
    const verification = await verifyMsg91AccessToken(accessToken);
    if (!verification.ok) {
      const accessTokenMessage = verification.code === '418'
        ? 'MSG91 blocked the backend request with code 418. The backend server outbound IP is not allowed by this Auth Key IP security rule. Check MSG91 Failed Logs for the blocked IP and add it to this Auth Key allowlist, then request a fresh OTP.'
        : 'MSG91 rejected the verification token. Check that the backend Auth Key belongs to the same MSG91 account as this widget, then request a fresh OTP.';
      return res.status(verification.status === 401 ? 401 : 502).json({
        code: 'MSG91_ACCESS_TOKEN_REJECTED',
        msg91Code: verification.code,
        message: accessTokenMessage,
      });
    }
    const verifiedPhone = normalizeIndianMobile(verification.identifier);
    if (!verifiedPhone) {
      return res.status(401).json({
        code: 'MSG91_IDENTIFIER_INVALID',
        message: 'MSG91 did not return a valid mobile number for this verification token.',
      });
    }
    if (verifiedPhone !== phone) {
      return res.status(401).json({
        code: 'MSG91_PHONE_MISMATCH',
        message: 'The verified mobile number does not match the number entered.',
      });
    }
    const secret = process.env.JWT_SECRET || process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error('JWT secret is not configured');
    const registrationToken = jwt.sign({ phone, purpose: 'mobile-registration' }, secret, { expiresIn: '10m' });
    return res.json({ message: 'Mobile number verified', registrationToken });
  } catch (error) {
    console.error('Registration access-token verification error:', error);
    const missingConfig = error instanceof Error && error.message.includes('must be configured');
    return res.status(missingConfig ? 503 : 502).json({
      message: missingConfig ? 'MSG91 Auth Key is not configured' : 'Could not verify the MSG91 token. Please try again.',
    });
  }
});

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = normalizeEmail(req.body?.email);
    const phone = normalizeIndianMobile(req.body?.phone);
    const password = req.body?.password;
    const registrationToken = req.body?.registrationToken;
    if (!name || name.length > 120 || !email || !phone || typeof password !== 'string' || typeof registrationToken !== 'string') {
      return res.status(400).json({ message: 'Name, valid email, mobile, password, and verified mobile are required' });
    }
    if (
      Buffer.byteLength(password, 'utf8') > 72 || password.length < 8
      || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[@$!%*?&]/.test(password)
    ) {
      return res.status(400).json({ message: 'Password must include uppercase, lowercase, number, and special character' });
    }

    const secret = process.env.JWT_SECRET || process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error('JWT secret is not configured');
    let challenge: jwt.JwtPayload;
    try {
      challenge = jwt.verify(registrationToken, secret) as jwt.JwtPayload;
    } catch {
      return res.status(401).json({ message: 'Mobile verification expired. Please verify your number again.' });
    }
    if (challenge.purpose !== 'mobile-registration' || challenge.phone !== phone) {
      return res.status(401).json({ message: 'Mobile verification does not match this number' });
    }

    if (await userRepo.getUserByPhone(phone)) {
      return res.status(409).json({ code: 'MOBILE_ALREADY_REGISTERED', message: registeredMobileMessage });
    }
    if (await userRepo.getUserByEmail(email)) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const { id } = await userRepo.createUser(name, email, phone, hashedPassword);
    const accessToken = generateAccessToken(id);
    const refreshToken = generateRefreshToken(id);
    await userRepo.updateRefreshToken(id, refreshToken);
    const user = await userRepo.getUserById(id);
    return res.status(201).json({ accessToken, refreshToken, user: toPublicUser(user!) });
  } catch (error: any) {
    console.error('Registration error:', error);
    if (error.code === 11000 || error.code === 'ER_DUP_ENTRY') {
      const field = /email/i.test(error.message) ? 'Email' : 'Phone number';
      return res.status(409).json({ message: `${field} already registered` });
    }
    return res.status(500).json({ message: 'Registration failed' });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const identifier = typeof req.body?.emailOrPhone === 'string'
      ? req.body.emailOrPhone.trim()
      : typeof req.body?.phone === 'string'
        ? req.body.phone.trim()
        : '';
    const password = req.body?.password;

    if (!identifier || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Email or valid mobile number and password are required' });
    }

    const email = normalizeEmail(identifier);
    const phone = email ? null : normalizeIndianMobile(identifier);
    if (!email && !phone) {
      return res.status(400).json({ message: 'Enter a valid email address or mobile number' });
    }

    // Never accept the retired administrator identity, even if a stale database
    // record remains until the one-time migration has been run.
    if (email === RETIRED_ADMIN_EMAIL) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = email
      ? await userRepo.getUserByEmail(email)
      : await userRepo.getUserByPhone(phone!);
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);
    await userRepo.updateRefreshToken(user.id, refreshToken);

    res.json({ accessToken, refreshToken, user: toPublicUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// ── POST /api/auth/refresh-token ─────────────────────────────────────────────
router.post('/refresh-token', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: 'Refresh token required' });

    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || ''
    ) as { userId: string | number };

    const user = await userRepo.getUserById(String(decoded.userId));
    if (!user || user.refresh_token !== refreshToken) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const newAccessToken = generateAccessToken(user.id);
    res.json({ accessToken: newAccessToken });
  } catch (error) {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
});

// ── POST /api/auth/logout ────────────────────────────────────────────────────
router.post('/logout', authenticate, async (req: AuthRequest, res) => {
  try {
    await userRepo.updateRefreshToken(req.user!.id, null);
    res.json({ message: 'Logged out successfully' });
  } catch {
    res.status(500).json({ message: 'Logout failed' });
  }
});

// ── POST /api/auth/forgot-password ──────────────────────────────────────────
router.post('/forgot-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) return res.status(400).json({ message: 'A valid email address is required' });
    if (!applyResetRateLimits(req, res, email, 'send')) return;

    const user = await userRepo.getUserByEmail(email);
    if (!user) {
      return res.json({
        message: 'If an account exists for this email, a verification code has been sent.',
        resendAfterSeconds: 60,
      });
    }

    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
    const hashedOTP = getResetOTPHash(email, otp);
    const expires = new Date(Date.now() + RESET_OTP_TTL_MS);

    await userRepo.setResetToken(user.id, hashedOTP, expires);
    try {
      await sendOTPEmail(email, otp, 'password-reset', 5);
    } catch (error) {
      await userRepo.setResetToken(user.id, null, null);
      throw error;
    }

    res.json({
      message: 'If an account exists for this email, a verification code has been sent.',
      resendAfterSeconds: 60,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Failed to process request' });
  }
});

// ── POST /api/auth/verify-reset-otp ───────────────────────────────────────────
router.post('/verify-reset-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = req.body?.otp;
    if (!email || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'A valid email and 6-digit OTP are required' });
    }
    if (!applyResetRateLimits(req, res, email, 'verify')) return;

    const resetToken = crypto.randomBytes(32).toString('hex');
    const otpHash = getResetOTPHash(email, otp);
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = new Date(Date.now() + RESET_OTP_TTL_MS);
    const verified = await userRepo.consumeResetOTP(email, otpHash, resetTokenHash, expires);

    if (!verified) {
      return res.status(400).json({ message: 'Invalid or expired verification code' });
    }

    res.json({ message: 'OTP verified successfully', resetToken });
  } catch (error) {
    console.error('Reset OTP verification error:', error);
    res.status(500).json({ message: 'Failed to verify OTP' });
  }
});

// ── POST /api/auth/reset-password ────────────────────────────────────────────
router.post('/reset-password', async (req, res) => {
  try {
    const resetToken = req.body?.resetToken;
    const newPassword = req.body?.newPassword;
    if (typeof resetToken !== 'string' || !/^[a-f0-9]{64}$/.test(resetToken)) {
      return res.status(400).json({ message: 'A valid reset token is required' });
    }
    if (
      typeof newPassword !== 'string'
      || Buffer.byteLength(newPassword, 'utf8') > 72
      || newPassword.length < 8
      || !/[A-Z]/.test(newPassword)
      || !/[a-z]/.test(newPassword)
      || !/\d/.test(newPassword)
      || !/[@$!%*?&]/.test(newPassword)
    ) {
      return res.status(400).json({
        message: 'Password must be 8–72 bytes and include uppercase, lowercase, number, and special character',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const updated = await userRepo.resetPasswordWithToken(hashedToken, hashedPassword);
    if (!updated) return res.status(400).json({ message: 'Invalid or expired reset token' });

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reset password' });
  }
});

// ── GET /api/auth/profile ─────────────────────────────────────────────────────
router.get('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const user = await userRepo.getUserById(req.user!.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user: toPublicUser(user) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
});

// ── PUT /api/auth/profile ─────────────────────────────────────────────────────
router.put('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const { name, email, phone } = req.body;
    const userId = req.user!.id;

    // Duplicate checks (excluding current user)
    if (email) {
      const cnt = await userRepo.checkEmailExcluding(email, userId);
      if (cnt > 0) return res.status(400).json({ message: 'Email already in use' });
    }
    if (phone) {
      const cnt = await userRepo.checkPhoneExcluding(phone, userId);
      if (cnt > 0) return res.status(400).json({ message: 'Phone number already in use' });
    }

    const updated = await userRepo.updateProfile(
      userId,
      name || req.user!.name,
      email || req.user!.email,
      phone ?? req.user!.phone ?? null
    );

    if (!updated) return res.status(404).json({ message: 'User not found' });
    res.json({ user: toPublicUser(updated) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// ── PUT /api/auth/change-password ────────────────────────────────────────────
router.put('/change-password', authenticate, async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await userRepo.getUserById(req.user!.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Current password is incorrect' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await userRepo.updatePassword(user.id, hashedPassword);

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to change password' });
  }
});

export default router;
