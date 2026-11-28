import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import { Testimonial } from '../models/Testimonial';
import { toObjectId } from '../config/db';

const router = express.Router();

// ── GET /api/testimonials  (public — active only) ─────────────────────────────
router.get('/', async (_req, res) => {
  try {
    const docs = await Testimonial.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(docs);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch testimonials' });
  }
});

// ── GET /api/testimonials/admin  (admin — all) ─────────────────────────────────
router.get('/admin', authenticate, isAdmin, async (_req, res) => {
  try {
    const docs = await Testimonial.find().sort({ createdAt: -1 });
    res.json(docs);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch testimonials' });
  }
});

// ── POST /api/testimonials  (admin) ────────────────────────────────────────────
router.post('/', authenticate, isAdmin, async (req, res) => {
  try {
    const { customerName, reviewText, rating = 5, isActive = true } = req.body;

    if (!customerName || !reviewText) {
      return res.status(400).json({ message: 'customerName and reviewText are required' });
    }

    const doc = new Testimonial({
      customerName: customerName.trim(),
      reviewText: reviewText.trim(),
      rating: Number(rating),
      isActive: Boolean(isActive),
    });

    await doc.save();
    res.status(201).json(doc);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create testimonial' });
  }
});

// ── PUT /api/testimonials/:id  (admin) ─────────────────────────────────────────
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const objId = toObjectId(req.params.id);
    if (!objId) return res.status(400).json({ message: 'Invalid ID' });

    const { customerName, reviewText, rating, isActive } = req.body;

    const updated = await Testimonial.findByIdAndUpdate(
      objId,
      {
        ...(customerName !== undefined && { customerName: customerName.trim() }),
        ...(reviewText !== undefined && { reviewText: reviewText.trim() }),
        ...(rating !== undefined && { rating: Number(rating) }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
      { new: true }
    );

    if (!updated) return res.status(404).json({ message: 'Testimonial not found' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update testimonial' });
  }
});

// ── DELETE /api/testimonials/:id  (admin) ──────────────────────────────────────
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const objId = toObjectId(req.params.id);
    if (!objId) return res.status(400).json({ message: 'Invalid ID' });

    await Testimonial.findByIdAndDelete(objId);
    res.json({ message: 'Testimonial deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete testimonial' });
  }
});

export default router;
