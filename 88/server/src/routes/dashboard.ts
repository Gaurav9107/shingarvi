import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { Category } from '../models/Category';

const router = express.Router();

router.use(authenticate, isAdmin);

// ── GET /api/dashboard/summary ─────────────────────────────────────────────
router.get('/summary', async (_req, res) => {
  try {
    const [totalOrders, revAgg, totalProducts, totalCustomers, pendingOrders, lowStockProducts] = await Promise.all([
      Order.countDocuments(),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      Order.countDocuments({ status: 'pending' }),
      Product.countDocuments({ stock: { $lte: 5 }, isActive: true }),
    ]);

    const totalRevenue = revAgg[0]?.total || 0;

    res.json({
      TotalOrders: totalOrders,
      TotalRevenue: totalRevenue,
      TotalProducts: totalProducts,
      TotalCustomers: totalCustomers,
      PendingOrders: pendingOrders,
      LowStockProducts: lowStockProducts,
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard summary' });
  }
});

// ── GET /api/dashboard/top-products ────────────────────────────────────────
router.get('/top-products', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 5)));
    const products = await Product.find({ isActive: true })
      .sort({ salesCount: -1, totalRevenue: -1, createdAt: -1 })
      .limit(limit);

    const rows = products.map(p => ({
      ProductId: p._id.toString(),
      id: p._id.toString(),
      ProductName: p.name,
      Price: p.price,
      SalesCount: p.salesCount || 0,
      TotalRevenue: p.totalRevenue || 0,
    }));

    res.json(rows);
  } catch (error) {
    console.warn('Dashboard top-products error:', error);
    res.json([]);
  }
});

// ── GET /api/dashboard/recent-orders ───────────────────────────────────────
router.get('/recent-orders', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 8)));
    const orders = await Order.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit);

    const rows = orders.map(o => {
      const u = o.userId as any;
      return {
        OrderId: o._id.toString(),
        OrderNumber: o._id.toString().substring(18).toUpperCase(),
        TotalAmount: o.totalAmount,
        OrderStatus: o.status,
        CreatedAt: o.createdAt,
        CustomerEmail: u?.email || '',
        CustomerName: u?.name || o.shippingAddress?.name || '',
      };
    });

    res.json(rows);
  } catch (error) {
    console.warn('Dashboard recent-orders error:', error);
    res.json([]);
  }
});

// ── GET /api/dashboard/revenue-chart ───────────────────────────────────────
router.get('/revenue-chart', async (req, res) => {
  try {
    const timeRange = String(req.query.timeRange || 'month');
    const days = timeRange === 'week' ? 7 : 30;
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - days);

    const rows = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: sinceDate },
          status: { $ne: 'cancelled' },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          revenue: 1,
          orders: 1,
        },
      },
    ]);

    res.json(rows);
  } catch (error) {
    console.warn('Dashboard revenue-chart error:', error);
    res.json([]);
  }
});

// ── GET /api/dashboard/orders-chart ────────────────────────────────────────
router.get('/orders-chart', async (req, res) => {
  try {
    const timeRange = String(req.query.timeRange || 'month');
    const days = timeRange === 'week' ? 7 : 30;
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - days);

    const rows = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: sinceDate },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          orders: 1,
        },
      },
    ]);

    res.json(rows);
  } catch (error) {
    console.warn('Dashboard orders-chart error:', error);
    res.json([]);
  }
});

// ── GET /api/dashboard/top-categories ──────────────────────────────────────
router.get('/top-categories', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 5)));

    // Aggregate category revenue from products
    const rows = await Product.aggregate([
      {
        $group: {
          _id: '$categoryId',
          salesCount: { $sum: '$salesCount' },
          totalRevenue: { $sum: '$totalRevenue' },
        },
      },
      { $sort: { totalRevenue: -1, salesCount: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          CategoryId: { $toString: '$_id' },
          CategoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
          SalesCount: '$salesCount',
          TotalRevenue: '$totalRevenue',
        },
      },
    ]);

    res.json(rows);
  } catch (error) {
    console.warn('Dashboard top-categories error:', error);
    res.json([]);
  }
});

export default router;
