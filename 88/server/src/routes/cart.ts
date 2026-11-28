import express from 'express';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../types';
import * as productRepo from '../repositories/product.repository';
import { Cart } from '../models/Cart';
import { toObjectId } from '../config/db';

const router = express.Router();

export interface CartItem {
  productId: string;
  quantity:  number;
  price:     number;
  name:      string;
  image:     string;
}

export const getUserCart = async (userId: string | any): Promise<CartItem[]> => {
  const userObjId = toObjectId(userId);
  if (!userObjId) return [];

  const cart = await Cart.findOne({ userId: userObjId }).populate('items.productId');
  if (!cart) return [];

  const items: CartItem[] = [];
  for (const item of cart.items) {
    const product = item.productId as any;
    if (product && product.isActive) {
      items.push({
        productId: product._id.toString(),
        quantity: item.quantity,
        price: product.price,
        name: product.name,
        image: Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : '',
      });
    }
  }

  return items;
};

export const clearUserCart = async (userId: string | any): Promise<void> => {
  const userObjId = toObjectId(userId);
  if (!userObjId) return;
  await Cart.findOneAndUpdate({ userId: userObjId }, { items: [] });
};

// ── GET /api/cart ─────────────────────────────────────────────────────────────
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const items = await getUserCart(req.user!.id);
    res.json({ items, count: items.reduce((s, i) => s + i.quantity, 0) });
  } catch (error) {
    console.error('GET /api/cart error:', error);
    res.status(500).json({ message: 'Failed to fetch cart' });
  }
});

// ── POST /api/cart/add ────────────────────────────────────────────────────────
router.post('/add', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const userObjId = toObjectId(userId);
    const { productId, quantity = 1 } = req.body;
    const pidStr = String(productId || '');
    const pObjId = toObjectId(productId);

    if (!userObjId) return res.status(401).json({ message: 'Please log in to add items to your cart' });
    if (!pObjId) return res.status(400).json({ message: 'Invalid product ID' });

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: 'Invalid quantity' });
    }

    const product = await productRepo.getProductById(pidStr);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.isActive === false || product.is_active === 0) {
      return res.status(400).json({ message: 'Product is unavailable' });
    }
    if (!Number.isFinite(product.stock) || product.stock < qty) {
      return res.status(400).json({ message: 'Insufficient stock' });
    }

    try {
      await Cart.updateOne(
        { userId: userObjId },
        { $setOnInsert: { userId: userObjId, items: [] } },
        { upsert: true }
      );
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }

    const existingItemFilter = {
      userId: userObjId,
      items: {
        $elemMatch: {
          productId: pObjId,
          quantity: { $lte: product.stock - qty },
        },
      },
    };

    let updatedCart = await Cart.findOneAndUpdate(
      existingItemFilter,
      { $inc: { 'items.$.quantity': qty } },
      { new: true }
    );

    if (!updatedCart) {
      const addedItem = await Cart.updateOne(
        {
          userId: userObjId,
          items: { $not: { $elemMatch: { productId: pObjId } } },
        },
        { $push: { items: { productId: pObjId, quantity: qty } } }
      );

      if (addedItem.modifiedCount === 0) {
        updatedCart = await Cart.findOneAndUpdate(
          existingItemFilter,
          { $inc: { 'items.$.quantity': qty } },
          { new: true }
        );
      }

      if (!updatedCart && addedItem.modifiedCount === 0) {
        return res.status(400).json({ message: 'Insufficient stock' });
      }
    }

    const items = await getUserCart(userId);
    res.json({ message: 'Item added to cart', items });
  } catch (error) {
    console.error('POST /api/cart/add error:', error);
    res.status(500).json({ message: 'Failed to add to cart' });
  }
});

// ── PUT /api/cart/update ──────────────────────────────────────────────────────
router.put('/update', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const userObjId = toObjectId(userId);
    const { productId, quantity } = req.body;
    const pObjId = toObjectId(productId);

    if (!pObjId) return res.status(400).json({ message: 'Invalid product ID' });

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: 'Invalid quantity' });
    }

    const cart = await Cart.findOne({ userId: userObjId });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const item = cart.items.find(i => i.productId.toString() === pObjId.toString());
    if (!item) return res.status(404).json({ message: 'Item not in cart' });

    const product = await productRepo.getProductById(String(productId));
    if (!product || qty > product.stock) {
      return res.status(400).json({ message: 'Insufficient stock' });
    }

    item.quantity = qty;
    await cart.save();

    const items = await getUserCart(userId);
    res.json({ message: 'Cart updated', items });
  } catch (error) {
    console.error('PUT /api/cart/update error:', error);
    res.status(500).json({ message: 'Failed to update cart' });
  }
});

// ── DELETE /api/cart/remove/:productId ───────────────────────────────────────
router.delete('/remove/:productId', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const userObjId = toObjectId(userId);
    const pObjId = toObjectId(req.params.productId);

    if (pObjId && userObjId) {
      await Cart.findOneAndUpdate(
        { userId: userObjId },
        { $pull: { items: { productId: pObjId } } }
      );
    }

    const items = await getUserCart(userId);
    res.json({ message: 'Item removed', items });
  } catch (error) {
    console.error('DELETE /api/cart/remove error:', error);
    res.status(500).json({ message: 'Failed to remove item' });
  }
});

// ── DELETE /api/cart/clear ────────────────────────────────────────────────────
router.delete('/clear', authenticate, async (req: AuthRequest, res) => {
  try {
    await clearUserCart(req.user!.id);
    res.json({ message: 'Cart cleared', items: [] });
  } catch (error) {
    res.status(500).json({ message: 'Failed to clear cart' });
  }
});

export default router;
