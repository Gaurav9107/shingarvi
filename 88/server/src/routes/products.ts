import express from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import * as productRepo from '../repositories/product.repository';

const router = express.Router();

// ── GET /api/products/best-sellers ─────────────────────────────────────────────
router.get('/best-sellers', async (req, res) => {
  try {
    const limit = Number(req.query.limit || 6);
    // timeframe may be sent as '30d' or numeric days
    const tf = String(req.query.timeframe || req.query.timeframeDays || '') || '';
    let days = 30;
    if (tf) {
      const m = String(tf).match(/(\d+)/);
      if (m) days = Number(m[1]);
    } else if (req.query.days) {
      days = Number(req.query.days || 30);
    }
    const categoryId = req.query.category ? String(req.query.category) : undefined;

    const products = await productRepo.getBestSellers(limit, days, categoryId);
    const result = products.map(p => ({
      ...p,
      images: productRepo.parseImages(p),
    }));
    res.json(result);
  } catch (error) {
    console.error('GET /api/products/best-sellers error:', (error as any)?.message || error);
    res.status(500).json({ message: 'Failed to fetch best sellers' });
  }
});

// ── GET /api/products ─────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { categoryId, materialType, minPrice, maxPrice, search, limit, offset } = req.query;

    const products = await productRepo.getProducts({
      categoryId:   categoryId   ? String(categoryId)   : undefined,
      materialType: materialType ? String(materialType)  : undefined,
      minPrice:     minPrice     ? Number(minPrice)      : undefined,
      maxPrice:     maxPrice     ? Number(maxPrice)      : undefined,
      search:       search       ? String(search)        : undefined,
      limit:        limit        ? Number(limit)         : 50,
      offset:       offset       ? Number(offset)        : 0,
    });

    // Parse images array for each product
    const result = products.map(p => ({
      ...p,
      images: productRepo.parseImages(p),
    }));

    res.json(result);
  } catch (error) {
    console.error('GET /api/products error:', error);
    res.status(500).json({ message: 'Failed to fetch products' });
  }
});

// ── GET /api/products/:id ─────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const product = await productRepo.getProductById(String(req.params.id));
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ ...product, images: productRepo.parseImages(product) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch product' });
  }
});

// ── POST /api/products  (admin) ───────────────────────────────────────────────
router.post('/', authenticate, isAdmin, async (req, res) => {
  try {
    const {
      name, categoryId, materialType, price, discount = 0,
      deliveryDays = 5, description, careInstructions, stock = 0, images = [],
    } = req.body;

    if (!name || !categoryId || price === undefined) {
      return res.status(400).json({ message: 'Name, categoryId and price are required' });
    }

    const { id } = await productRepo.createProduct({
      name,
      categoryId: String(categoryId),
      materialType: materialType || 'Gold',
      price: Number(price),
      discount: Number(discount),
      deliveryDays: Number(deliveryDays),
      description: description || '',
      careInstructions: careInstructions || null,
      stock: Number(stock),
    });

    // Normalize images input to array of strings
    let imageList: string[] = [];
    if (Array.isArray(images)) {
      imageList = images.map(img => String(img).trim()).filter(Boolean);
    } else if (typeof images === 'string' && images.trim()) {
      imageList = images.split(',').map(img => img.trim()).filter(Boolean);
    }

    // Attach images
    for (let i = 0; i < imageList.length; i++) {
      await productRepo.addProductImage(id, imageList[i], i);
    }

    const product = await productRepo.getProductById(id);
    res.status(201).json({ ...product, images: productRepo.parseImages(product!) });
  } catch (error) {
    console.error('POST /api/products error:', error);
    res.status(500).json({ message: 'Failed to create product' });
  }
});

// ── PUT /api/products/:id  (admin) ────────────────────────────────────────────
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const id = String(req.params.id);
    const {
      name, categoryId, materialType, price, discount,
      deliveryDays, description, careInstructions, stock, isActive, images,
    } = req.body;

    await productRepo.updateProduct(id, {
      name,
      categoryId: String(categoryId),
      materialType: materialType || 'Gold',
      price: Number(price),
      discount: Number(discount ?? 0),
      deliveryDays: Number(deliveryDays ?? 5),
      description: description || '',
      careInstructions: careInstructions || null,
      stock: Number(stock ?? 0),
      isActive: isActive !== false,
    });

    // Replace images if provided
    if (images !== undefined) {
      let imageList: string[] = [];
      if (Array.isArray(images)) {
        imageList = images.map(img => String(img).trim()).filter(Boolean);
      } else if (typeof images === 'string' && images.trim()) {
        imageList = images.split(',').map(img => img.trim()).filter(Boolean);
      }

      await productRepo.replaceProductImages(id);
      for (let i = 0; i < imageList.length; i++) {
        await productRepo.addProductImage(id, imageList[i], i);
      }
    }

    const product = await productRepo.getProductById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ ...product, images: productRepo.parseImages(product) });
  } catch (error) {
    console.error('PUT /api/products error:', error);
    res.status(500).json({ message: 'Failed to update product' });
  }
});

// ── DELETE /api/products/:id  (admin — soft delete) ───────────────────────────
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    await productRepo.deleteProduct(String(req.params.id));
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete product' });
  }
});

// ── PATCH /api/products/:id/stock  (admin — update stock only) ────────────────
router.patch('/:id/stock', authenticate, isAdmin, async (req, res) => {
  try {
    const id = String(req.params.id);
    const { stock } = req.body;

    if (stock === undefined || stock === null || isNaN(Number(stock))) {
      return res.status(400).json({ message: 'stock value is required' });
    }

    const product = await productRepo.getProductById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const delta = Number(stock) - product.stock;
    const newStock = await productRepo.updateStock(id, delta);

    res.json({ id, stock: newStock });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update stock' });
  }
});

export default router;
