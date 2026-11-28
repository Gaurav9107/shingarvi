import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

if (process.env.NODE_ENV === 'production') {
  const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'MONGODB_URI',
    'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'];
  const missing = required.filter(name => !process.env[name]);
  if (!process.env.CORS_ORIGIN) missing.push('CORS_ORIGIN');
  if (missing.length) throw new Error(`Missing production environment variables: ${missing.join(', ')}`);
}

import { connectDB } from './config/db';
import authRoutes from './routes/auth';
import otpRoutes from './routes/otp';
import productRoutes from './routes/products';
import orderRoutes from './routes/orders';
import categoryRoutes from './routes/categories';
import subcategoryRoutes from './routes/subcategories';
import settingsRoutes from './routes/settings';
import paymentRoutes from './routes/payment';
import cartRoutes from './routes/cart';
import wishlistRoutes from './routes/wishlist';
import couponRoutes from './routes/coupons';
import deliveryOptionsRoutes from './routes/deliveryOptions';
import uploadRoutes from './routes/upload';
import bannerRoutes from './routes/banners';
import userRoutes from './routes/users';
import dashboardRoutes from './routes/dashboard';
import testimonialRoutes from './routes/testimonials';
import shadowfaxRoutes from "./routes/shadowfax.routes";


const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Basic security headers without an additional runtime dependency.
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...(isProduction ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  });
  next();
});

// Per-process request throttling for public API abuse. Use a shared store at scale.
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
app.use('/api', (req, res, next) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + 60_000 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 300) {
    res.set('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ message: 'Too many requests. Please try again shortly.' });
  }
  if (rateBuckets.size > 10_000) {
    for (const [bucketKey, value] of rateBuckets) if (value.resetAt <= now) rateBuckets.delete(bucketKey);
  }
  next();
});

// ── CORS ─────────────────────────────────────────────────────────────────────
const configuredOrigins = (process.env.CORS_ORIGIN || (isProduction ? '' : 'http://localhost:5173'))
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, mobile apps, server-to-server)
    if (!origin) return callback(null, true);
    // Allow configured origins
    if (configuredOrigins.includes(origin)) return callback(null, true);
    // Local development origins are only allowed outside production.
    if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// ── Body Parsers ──────────────────────────────────────────────────────────────
// JSON parser must come BEFORE payment routes so non-webhook paths can access req.body
app.use(express.json({ limit: '1mb' }));

// Razorpay signs the raw body; apply the raw parser only to the webhook path.
app.use('/api/payment', (req, res, next) => {
  if (req.path === '/webhook') return express.raw({ type: 'application/json' })(req, res, next);
  next();
}, paymentRoutes);


// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/otp',          otpRoutes);
app.use('/api/products',     productRoutes);
app.use('/api/orders',       orderRoutes);
app.use('/api/categories',   categoryRoutes);
app.use('/api/subcategories',subcategoryRoutes);
app.use('/api/settings',     settingsRoutes);
app.use('/api/cart',         cartRoutes);
app.use('/api/wishlist',     wishlistRoutes);
app.use('/api/coupons',      couponRoutes);
app.use('/api/delivery-options', deliveryOptionsRoutes);
app.use('/api/upload',        uploadRoutes);
app.use('/api/banners',      bannerRoutes);
app.use('/api/users',        userRoutes);
app.use('/api/dashboard',    dashboardRoutes);
app.use('/api/testimonials', testimonialRoutes);
app.use("/api/shadowfax", shadowfaxRoutes);

app.get('/', (_req, res) => {
  res.json({ message: '🌸 Adaah Jewels API is running', version: '1.0.0' });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (!isProduction) console.error(err);
  const status = Number(err.status);
  res.status(status >= 400 && status < 500 ? status : 500).json({
    message: status >= 400 && status < 500 ? err.message : 'Internal server error',
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
void connectDB();

app.listen(PORT, () => {
  console.log(`✨ Server running on port ${PORT}`);
  console.log(`   Allowed origin count: ${configuredOrigins.length}`);
});
