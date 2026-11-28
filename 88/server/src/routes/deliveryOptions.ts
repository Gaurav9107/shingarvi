import express from 'express';
import { DeliveryOption } from '../models/DeliveryOption';

const router = express.Router();

const DEFAULT_DELIVERY_OPTIONS = [
  { name: 'Standard Shipping', priceCents: 9900, price: 99, estimatedDays: '3-5 business days', isActive: true },
  { name: 'Express Shipping', priceCents: 19900, price: 199, estimatedDays: '1-2 business days', isActive: true },
];

// GET /api/delivery-options  — public
router.get('/', async (_req, res) => {
  try {
    let docs = await DeliveryOption.find({ isActive: true });
    if (!docs || docs.length === 0) {
      // Seed default delivery options if empty
      docs = await DeliveryOption.create(DEFAULT_DELIVERY_OPTIONS);
    }
    const out = docs.map((r: any) => ({
      id: r._id.toString(),
      _id: r._id.toString(),
      name: r.name,
      price_cents: r.priceCents,
      price: r.price,
      estimated_days: r.estimatedDays,
    }));
    res.json(out);
  } catch (err: any) {
    console.warn('Delivery options query fallback:', err?.message || err);
    res.json(DEFAULT_DELIVERY_OPTIONS.map((d, idx) => ({ ...d, id: String(idx + 1) })));
  }
});

export default router;
