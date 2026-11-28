import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { toObjectId } from '../config/db';
import * as userRepo from '../repositories/user.repository';

const router = express.Router();

// ── GET /api/users  (admin — all customers with stats) ─────────────────────
router.get('/', authenticate, isAdmin, async (req, res) => {
  try {
    const limit  = Number(req.query.limit  || 100);
    const offset = Number(req.query.offset || 0);

    const customers = await User.find({ role: 'customer' })
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit);

    // Get order stats for each customer
    const userIds = customers.map(c => c._id);
    const stats = await Order.aggregate([
      { $match: { userId: { $in: userIds }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$userId',
          total_orders: { $sum: 1 },
          total_spent: { $sum: '$totalAmount' },
        },
      },
    ]);

    const statsMap = new Map<string, { total_orders: number; total_spent: number }>();
    stats.forEach(s => {
      statsMap.set(s._id.toString(), {
        total_orders: s.total_orders,
        total_spent: s.total_spent,
      });
    });

    const rows = customers.map(c => {
      const idStr = c._id.toString();
      const st = statsMap.get(idStr) || { total_orders: 0, total_spent: 0 };
      return {
        id: idStr,
        _id: idStr,
        name: c.name,
        email: c.email,
        phone: c.phone || '',
        role: c.role,
        created_at: c.createdAt,
        total_orders: st.total_orders,
        total_spent: st.total_spent,
      };
    });

    res.json(rows);
  } catch (error) {
    console.error('GET /api/users error:', error);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

// ── GET /api/users/:id  (admin) ────────────────────────────────────────────
router.get('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const user = await userRepo.getUserById(String(req.params.id));
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Strip sensitive fields
    const { password: _pw, refresh_token: _rt, reset_password_token: _rpt, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch user' });
  }
});

// ── GET /api/users/:id/orders  (admin) ─────────────────────────────────────
router.get('/:id/orders', authenticate, isAdmin, async (req, res) => {
  try {
    const objId = toObjectId(req.params.id);
    if (!objId) return res.status(400).json({ message: 'Invalid user ID' });

    const orders = await Order.find({ userId: objId }).sort({ createdAt: -1 });

    const normalized = orders.map((o: any) => {
      const idStr = o._id.toString();
      return {
        id: idStr,
        _id: idStr,
        OrderId: idStr,
        OrderNumber: idStr.substring(18).toUpperCase(),
        TotalAmount: o.totalAmount,
        total_amount: o.totalAmount,
        OrderStatus: o.status,
        status: o.status,
        payment_method: o.paymentMethod,
        created_at: o.createdAt,
        CreatedAt: o.createdAt,
      };
    });

    res.json(normalized);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch user orders' });
  }
});

// ── DELETE /api/users/:id  (admin) ─────────────────────────────────────────
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const objId = toObjectId(req.params.id);
    if (!objId) return res.status(400).json({ message: 'Invalid user ID' });

    const user = await User.findById(objId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Cannot delete an admin account' });
    }

    await User.findByIdAndDelete(objId);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

export default router;
