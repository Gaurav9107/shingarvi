import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import { AuthRequest } from '../types';
import { Coupon } from '../models/Coupon';
import * as couponRepo from '../repositories/coupon.repository';
import * as settingsRepo from '../repositories/settings.repository';

const router = express.Router();

router.get('/available', authenticate, async (req: AuthRequest, res) => {
  try {
    const activeCoupons = await Coupon.find({ isActive: true }).select('code').lean();
    const availableCoupons = [];

    for (const activeCoupon of activeCoupons) {
      const coupon = await couponRepo.getCouponByCode(activeCoupon.code, req.user!.id);
      if (coupon) {
        availableCoupons.push({
          id: coupon.id,
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          oneTimePerUser: coupon.oneTimePerUser,
          newUsersOnly: coupon.newUsersOnly,
        });
      }
    }

    res.json(availableCoupons);
  } catch (error) {
    console.error('Available coupons lookup failed:', error);
    res.status(500).json({ message: 'Failed to load available coupons' });
  }
});

type CouponInput = {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxUses: number | null;
  validFrom: string | null;
  validTo: string | null;
  newUsersOnly?: boolean;
};

type CouponInputValidation =
  | { error: string; value?: never }
  | { value: CouponInput; error?: never };

const validateCouponInput = (input: {
  code: unknown;
  discountType: unknown;
  discountValue: unknown;
  maxUses: unknown;
  validFrom: unknown;
  validTo: unknown;
}): CouponInputValidation => {
  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';
  const discountType = input.discountType;
  const discountValue = Number(input.discountValue);
  const maxUses = input.maxUses === null || input.maxUses === '' || input.maxUses === undefined
    ? null
    : Number(input.maxUses);
  const validFrom = input.validFrom ? String(input.validFrom) : null;
  const validTo = input.validTo ? String(input.validTo) : null;

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return { error: 'Code must be 3–30 characters using letters, numbers, hyphens, or underscores' };
  }
  if (discountType !== 'percentage' && discountType !== 'fixed') {
    return { error: 'Discount type must be percentage or fixed' };
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0 ||
      (discountType === 'percentage' && discountValue > 100)) {
    return { error: discountType === 'percentage'
      ? 'Percentage discount must be greater than 0 and no more than 100'
      : 'Fixed discount must be greater than 0' };
  }
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return { error: 'Maximum uses must be a positive whole number' };
  }

  const parsedFrom = validFrom ? new Date(validFrom) : null;
  const parsedTo = validTo ? new Date(validTo) : null;
  if ((parsedFrom && !Number.isFinite(parsedFrom.getTime()))
      || (parsedTo && !Number.isFinite(parsedTo.getTime()))) {
    return { error: 'Enter valid coupon dates' };
  }
  if (parsedFrom && parsedTo && parsedFrom > parsedTo) {
    return { error: 'Valid To must be on or after Valid From' };
  }

  return {
    value: {
      code,
      discountType: discountType as CouponInput['discountType'],
      discountValue,
      maxUses,
      validFrom,
      validTo,
    },
  };
};

// ── GET /api/coupons/validate?code=XXX&subtotal=NNN (authenticated) ──────────
router.get('/validate', authenticate, async (req: AuthRequest, res) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const subtotal = Number(req.query.subtotal);
    if (!code) return res.status(400).json({ message: 'Coupon code required' });
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return res.status(400).json({ message: 'A valid order subtotal is required' });
    }

    const coupon = await couponRepo.getCouponByCode(code, req.user!.id);

    if (!coupon) {
      return res.status(404).json({
        valid: false,
        message: 'Coupon is unavailable or you are not eligible to use it',
      });
    }
    const rawDiscount = coupon.discount_type === 'percentage'
      ? subtotal * coupon.discount_value / 100
      : coupon.discount_value;
    const discountAmount = Math.round(Math.min(subtotal, rawDiscount) * 100) / 100;

    res.json({
      valid:         true,
      code:          coupon.code,
      discountType:  coupon.discount_type,
      discountValue: coupon.discount_value,
      discountAmount,
      oneTimePerUser: coupon.one_time_per_user,
      newUsersOnly: coupon.new_users_only,
    });
  } catch {
    res.status(500).json({ message: 'Failed to validate coupon' });
  }
});

// ── GET /api/coupons/active  (public) ───────────────────────────────────────
router.get('/active', async (_req, res) => {
  try {
    const selectedCouponId = await settingsRepo.getSelectedWebsiteCouponId();
    if (!selectedCouponId) return res.json([]);
    const selected = await couponRepo.getCouponById(selectedCouponId);
    if (!selected) return res.json([]);
    const available = await couponRepo.getCouponByCode(selected.code);
    if (!available || available.id !== selectedCouponId) return res.json([]);
    return res.json([{
      id: selected.id,
      code: selected.code,
      discountType: selected.discount_type,
      discountValue: selected.discount_value,
    }]);
  } catch (err: any) {
    console.error('Failed to fetch active coupons', err?.message || err);
    res.status(500).json({ message: 'Failed to fetch active coupons' });
  }
});

// ── GET /api/coupons/selection (admin) ──────────────────────────────────────
router.get('/selection', authenticate, isAdmin, async (_req, res) => {
  try {
    res.json({ couponId: await settingsRepo.getSelectedWebsiteCouponId() });
  } catch {
    res.status(500).json({ message: 'Failed to fetch website coupon selection' });
  }
});

// ── PUT /api/coupons/selection (admin) ──────────────────────────────────────
router.put('/selection', authenticate, isAdmin, async (req, res) => {
  try {
    const { couponId } = req.body;
    if (couponId !== null && typeof couponId !== 'string') {
      return res.status(400).json({ message: 'couponId must be a coupon ID or null' });
    }

    if (couponId !== null) {
      const coupon = await couponRepo.getCouponById(couponId);
      if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
      const available = await couponRepo.getCouponByCode(coupon.code);
      if (!available || available.id !== coupon.id) {
        return res.status(400).json({ message: 'Only an active, available coupon can be selected' });
      }
    }

    const selectedId = await settingsRepo.setSelectedWebsiteCouponId(couponId);
    res.json({ couponId: selectedId });
  } catch (err: any) {
    console.error('PUT /api/coupons/selection error:', err);
    res.status(500).json({ message: 'Failed to update website coupon selection' });
  }
});

// ── GET /api/coupons  (admin) ─────────────────────────────────────────────────
router.get('/', authenticate, isAdmin, async (_req, res) => {
  try {
    const coupons = await couponRepo.getCoupons();
    res.json(coupons);
  } catch {
    res.status(500).json({ message: 'Failed to fetch coupons' });
  }
});

// ── POST /api/coupons  (admin) ────────────────────────────────────────────────
router.post('/', authenticate, isAdmin, async (req, res) => {
  try {
    const parsed = validateCouponInput(req.body);
    if (!parsed.value) return res.status(400).json({ message: parsed.error });
    if (req.body.oneTimePerUser !== undefined && typeof req.body.oneTimePerUser !== 'boolean') {
      return res.status(400).json({ message: 'oneTimePerUser must be a boolean' });
    }
    if (req.body.newUsersOnly !== undefined && typeof req.body.newUsersOnly !== 'boolean') {
      return res.status(400).json({ message: 'newUsersOnly must be a boolean' });
    }
    if (req.body.isActive !== undefined && typeof req.body.isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean' });
    }
    const { code, discountType, discountValue, maxUses, validFrom, validTo } = parsed.value;

    const coupon = await couponRepo.createCoupon({
      code,
      discountType,
      discountValue,
      maxUses,
      oneTimePerUser: req.body.oneTimePerUser === true,
      newUsersOnly: req.body.newUsersOnly === true,
      validFrom,
      validTo,
      isActive: req.body.isActive ?? true,
    });
    res.status(201).json(coupon);
  } catch (err: any) {
    console.error('POST /api/coupons error:', err);
    if (err.code === 11000 || err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Coupon code already exists' });
    }
    res.status(500).json({ message: err.message || 'Failed to create coupon' });
  }
});

// ── PUT /api/coupons/:id  (admin) ─────────────────────────────────────────────
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const id = String(req.params.id);
    const existing = await couponRepo.getCouponById(id);
    if (!existing) return res.status(404).json({ message: 'Coupon not found' });
    if (req.body.oneTimePerUser !== undefined && typeof req.body.oneTimePerUser !== 'boolean') {
      return res.status(400).json({ message: 'oneTimePerUser must be a boolean' });
    }
    if (req.body.newUsersOnly !== undefined && typeof req.body.newUsersOnly !== 'boolean') {
      return res.status(400).json({ message: 'newUsersOnly must be a boolean' });
    }
    if (req.body.isActive !== undefined && typeof req.body.isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean' });
    }

    const parsed = validateCouponInput({
      code: req.body.code ?? existing.code,
      discountType: req.body.discountType ?? existing.discount_type,
      discountValue: req.body.discountValue ?? existing.discount_value,
      maxUses: req.body.maxUses !== undefined ? req.body.maxUses : existing.max_uses,
      validFrom: req.body.validFrom !== undefined
        ? req.body.validFrom
        : existing.valid_from?.toISOString() || null,
      validTo: req.body.validTo !== undefined
        ? req.body.validTo
        : existing.valid_to?.toISOString() || null,
    });
    if (!parsed.value) return res.status(400).json({ message: parsed.error });
    const { code: safeCode, discountType: safeType, discountValue: safeValue,
      maxUses: safeMaxUses, validFrom: safeFrom, validTo: safeTo } = parsed.value;

    const coupon = await couponRepo.updateCoupon(id, {
      code: safeCode,
      discountType: safeType,
      discountValue: safeValue,
      maxUses: safeMaxUses,
      oneTimePerUser: req.body.oneTimePerUser !== undefined
        ? req.body.oneTimePerUser === true
        : existing.one_time_per_user,
      newUsersOnly: req.body.newUsersOnly !== undefined
        ? req.body.newUsersOnly === true
        : Boolean(existing.new_users_only),
      validFrom: safeFrom,
      validTo: safeTo,
      isActive: req.body.isActive !== undefined
        ? req.body.isActive === true
        : Boolean(existing.is_active),
    });

    if (coupon && !coupon.is_active
        && await settingsRepo.getSelectedWebsiteCouponId() === coupon.id) {
      await settingsRepo.setSelectedWebsiteCouponId(null);
    }

    res.json(coupon);
  } catch (err: any) {
    console.error('PUT /api/coupons error:', err);
    if (err.code === 11000 || err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Coupon code already exists' });
    }
    res.status(500).json({ message: err.message || 'Failed to update coupon' });
  }
});

// ── DELETE /api/coupons/:id  (admin) ──────────────────────────────────────────
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const id = String(req.params.id);
    if (await settingsRepo.getSelectedWebsiteCouponId() === id) {
      await settingsRepo.setSelectedWebsiteCouponId(null);
    }
    await couponRepo.deleteCoupon(id);
    res.json({ message: 'Coupon deleted successfully' });
  } catch {
    res.status(500).json({ message: 'Failed to delete coupon' });
  }
});

export default router;
