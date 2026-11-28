import express from 'express';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../types';
import * as productRepo from '../repositories/product.repository';
import { Wishlist } from '../models/Wishlist';
import { toObjectId } from '../config/db';

const router = express.Router();

// ── GET /api/wishlist ─────────────────────────────────────────────────────────
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const userObjId = toObjectId(req.user!.id);
    if (!userObjId) return res.json({ items: [] });

    const wishlist = await Wishlist.findOne({ userId: userObjId }).populate('products');
    if (!wishlist) return res.json({ items: [] });

    const items = (wishlist.products || [])
      .filter((p: any) => p && p.isActive)
      .map((p: any) => ({
        id: p._id.toString(),
        _id: p._id.toString(),
        name: p.name,
        price: p.price,
        discount: p.discount,
        material_type: p.materialType,
        images: productRepo.parseImages(p),
        is_active: p.isActive ? 1 : 0,
        stock: p.stock,
      }));

    res.json({ items });
  } catch (error) {
    console.error('GET /api/wishlist error:', error);
    res.status(500).json({ message: 'Failed to fetch wishlist' });
  }
});

// ── POST /api/wishlist/add ────────────────────────────────────────────────────
router.post('/add', authenticate, async (req: AuthRequest, res) => {
  try {
    const userObjId = toObjectId(req.user!.id);
    const pObjId = toObjectId(req.body.productId);

    if (!userObjId || !pObjId) {
      return res.status(400).json({ message: 'Invalid product or user ID' });
    }

    const product = await productRepo.getProductById(String(req.body.productId));
    if (!product) return res.status(404).json({ message: 'Product not found' });

    await Wishlist.findOneAndUpdate(
      { userId: userObjId },
      { $addToSet: { products: pObjId } },
      { upsert: true, new: true }
    );

    res.json({ message: 'Added to wishlist' });
  } catch (error) {
    console.error('POST /api/wishlist/add error:', error);
    res.status(500).json({ message: 'Failed to add to wishlist' });
  }
});

// ── DELETE /api/wishlist/remove/:productId ────────────────────────────────────
router.delete('/remove/:productId', authenticate, async (req: AuthRequest, res) => {
  try {
    const userObjId = toObjectId(req.user!.id);
    const pObjId = toObjectId(req.params.productId);

    if (userObjId && pObjId) {
      await Wishlist.findOneAndUpdate(
        { userId: userObjId },
        { $pull: { products: pObjId } }
      );
    }

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    console.error('DELETE /api/wishlist/remove error:', error);
    res.status(500).json({ message: 'Failed to remove from wishlist' });
  }
});

export default router;
