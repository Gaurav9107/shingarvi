import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import * as bannerRepo from '../repositories/banner.repository';

const router = express.Router();

// ── GET /api/banners  (public — only active banners) ───────────────────────
router.get('/', async (req, res) => {
  try {
    const { position } = req.query;
    const banners = await bannerRepo.getBanners(position ? String(position) : undefined);
    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch banners' });
  }
});

// ── GET /api/banners/admin  (admin — all banners) ───────────────────────────
router.get('/admin', authenticate, isAdmin, async (_req, res) => {
  try {
    const banners = await bannerRepo.getBannersAdmin();
    res.json(banners);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch banners' });
  }
});

// ── GET /api/banners/:id ────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const banner = await bannerRepo.getBannerById(String(req.params.id));
    if (!banner) return res.status(404).json({ message: 'Banner not found' });
    res.json(banner);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch banner' });
  }
});

// ── POST /api/banners  (admin) ──────────────────────────────────────────────
router.post('/', authenticate, isAdmin, async (req, res) => {
  try {
    const { title, imageUrl, link, position = 'hero', displayOrder = 0, isActive = true } = req.body;

    if (!title || !imageUrl) {
      return res.status(400).json({ message: 'title and imageUrl are required' });
    }

    const banner = await bannerRepo.createBanner({
      title,
      imageUrl,
      link: link || null,
      position,
      displayOrder: Number(displayOrder),
      isActive: Boolean(isActive),
    });

    res.status(201).json(banner);
  } catch (error) {
    console.error('POST /api/banners error:', error);
    res.status(500).json({ message: 'Failed to create banner' });
  }
});

// ── PUT /api/banners/:id  (admin) ───────────────────────────────────────────
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const id = String(req.params.id);
    const { title, imageUrl, link, position, displayOrder, isActive } = req.body;

    const existing = await bannerRepo.getBannerById(id);
    if (!existing) return res.status(404).json({ message: 'Banner not found' });

    const banner = await bannerRepo.updateBanner(id, {
      title:        title        ?? existing.title,
      imageUrl:     imageUrl     ?? existing.image_url,
      link:         link !== undefined ? link : existing.link,
      position:     position     ?? existing.position,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : existing.display_order,
      isActive:     isActive     !== undefined ? Boolean(isActive)     : Boolean(existing.is_active),
    });

    res.json(banner);
  } catch (error) {
    console.error('PUT /api/banners error:', error);
    res.status(500).json({ message: 'Failed to update banner' });
  }
});

// ── DELETE /api/banners/:id  (admin) ────────────────────────────────────────
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    await bannerRepo.deleteBanner(String(req.params.id));
    res.json({ message: 'Banner deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete banner' });
  }
});

export default router;
