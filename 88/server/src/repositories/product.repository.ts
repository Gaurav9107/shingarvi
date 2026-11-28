import { Product, IProductDoc } from '../models/Product';
import { Category } from '../models/Category';
import { toObjectId } from '../config/db';

export interface DBProduct {
  id: string;
  _id?: string;
  name: string;
  category_id: string;
  categoryId?: string;
  material_type: string;
  materialType?: string;
  price: number;
  discount: number;
  delivery_days: number;
  deliveryDays?: number;
  description: string;
  care_instructions: string | null;
  careInstructions?: string | null;
  stock: number;
  is_active: number;
  isActive?: boolean;
  created_at: Date;
  subcategory_name?: string;
  subcategory_image?: string;
  parent_category_id?: string;
  parent_category_name?: string;
  images?: string | string[];
  sales_count?: number;
  salesCount?: number;
  total_revenue?: number;
  totalRevenue?: number;
}

export const parseImages = (product: any): string[] => {
  if (!product) return [];
  if (Array.isArray(product.images)) {
    return product.images.map((img: any) => String(img).trim()).filter(Boolean);
  }
  if (typeof product.images === 'string' && product.images.trim()) {
    return product.images.split(',').map((u: string) => u.trim()).filter(Boolean);
  }
  return [];
};

const formatProduct = async (p: IProductDoc | null): Promise<DBProduct | null> => {
  if (!p) return null;
  const idStr = p._id.toString();
  const catIdStr = p.categoryId ? p.categoryId.toString() : '';

  let subcategoryName = '';
  let subcategoryImage = '';
  let parentCategoryId = '';
  let parentCategoryName = '';

  try {
    const cat = await Category.findById(p.categoryId).populate('parentId', 'name');
    if (cat) {
      if (cat.parentId) {
        // cat is a subcategory
        subcategoryName = cat.name;
        subcategoryImage = cat.imageUrl || '';
        const parent = cat.parentId as any;
        parentCategoryId = parent?._id ? parent._id.toString() : '';
        parentCategoryName = parent?.name || '';
      } else {
        // cat is top-level
        parentCategoryId = cat._id.toString();
        parentCategoryName = cat.name;
        subcategoryName = cat.name;
      }
    }
  } catch (_) {
    // Non-fatal if category lookup fails
  }

  const imagesArr = Array.isArray(p.images) ? p.images : [];

  return {
    id: idStr,
    _id: idStr,
    name: p.name,
    category_id: catIdStr,
    categoryId: catIdStr,
    material_type: p.materialType,
    materialType: p.materialType,
    price: p.price,
    discount: p.discount,
    delivery_days: p.deliveryDays,
    deliveryDays: p.deliveryDays,
    description: p.description,
    care_instructions: p.careInstructions || null,
    careInstructions: p.careInstructions || null,
    stock: p.stock,
    is_active: p.isActive ? 1 : 0,
    isActive: p.isActive,
    created_at: p.createdAt,
    subcategory_name: subcategoryName,
    subcategory_image: subcategoryImage,
    parent_category_id: parentCategoryId,
    parent_category_name: parentCategoryName,
    images: imagesArr,
    sales_count: p.salesCount || 0,
    salesCount: p.salesCount || 0,
    total_revenue: p.totalRevenue || 0,
    totalRevenue: p.totalRevenue || 0,
  };
};

export const createProduct = async (data: {
  name: string;
  categoryId: string | any;
  materialType: string;
  price: number;
  discount: number;
  deliveryDays: number;
  description: string;
  careInstructions: string | null;
  stock: number;
}): Promise<{ id: string }> => {
  const catObjId = toObjectId(data.categoryId);
  const product = new Product({
    name: data.name.trim(),
    categoryId: catObjId,
    materialType: data.materialType || 'Gold',
    price: Number(data.price),
    discount: Number(data.discount || 0),
    deliveryDays: Number(data.deliveryDays || 5),
    description: data.description || '',
    careInstructions: data.careInstructions || null,
    stock: Number(data.stock || 0),
    images: [],
    isActive: true,
  });
  await product.save();
  return { id: product._id.toString() };
};

export const addProductImage = async (
  productId: string | any,
  imageUrl: string,
  _sortOrder?: number
): Promise<void> => {
  const objId = toObjectId(productId);
  if (!objId || !imageUrl) return;
  await Product.findByIdAndUpdate(objId, {
    $addToSet: { images: imageUrl.trim() },
  });
};

export const replaceProductImages = async (productId: string | any): Promise<void> => {
  const objId = toObjectId(productId);
  if (!objId) return;
  await Product.findByIdAndUpdate(objId, { images: [] });
};

export const getProducts = async (filters: {
  categoryId?: string | any;
  materialType?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<DBProduct[]> => {
  const query: any = { isActive: true };

  if (filters.categoryId) {
    const catObjId = toObjectId(filters.categoryId);
    if (catObjId) {
      // Find subcategories if this is a parent category
      const childCategories = await Category.find({ parentId: catObjId });
      const catIds = [catObjId, ...childCategories.map(c => c._id)];
      query.categoryId = { $in: catIds };
    }
  }

  if (filters.materialType && filters.materialType.trim()) {
    query.materialType = new RegExp(`^${filters.materialType.trim()}$`, 'i');
  }

  if (filters.minPrice !== undefined && filters.minPrice !== null && !isNaN(Number(filters.minPrice))) {
    query.price = { ...query.price, $gte: Number(filters.minPrice) };
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== null && !isNaN(Number(filters.maxPrice))) {
    query.price = { ...query.price, $lte: Number(filters.maxPrice) };
  }

  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    query.$or = [
      { name: new RegExp(term, 'i') },
      { description: new RegExp(term, 'i') },
      { materialType: new RegExp(term, 'i') },
    ];
  }

  const limit = filters.limit ? Math.max(1, Math.min(200, Number(filters.limit))) : 50;
  const offset = filters.offset ? Math.max(0, Number(filters.offset)) : 0;

  const products = await Product.find(query)
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit);

  return Promise.all(products.map(p => formatProduct(p).then(res => res!)));
};

export const getBestSellers = async (
  limit = 6,
  _days = 30,
  categoryId?: string | any
): Promise<DBProduct[]> => {
  const query: any = { isActive: true };

  if (categoryId) {
    const catObjId = toObjectId(categoryId);
    if (catObjId) {
      const childCategories = await Category.find({ parentId: catObjId });
      const catIds = [catObjId, ...childCategories.map(c => c._id)];
      query.categoryId = { $in: catIds };
    }
  }

  const limitNum = Math.max(1, Math.min(100, Number(limit || 6)));

  const products = await Product.find(query)
    .sort({ salesCount: -1, createdAt: -1 })
    .limit(limitNum);

  return Promise.all(products.map(p => formatProduct(p).then(res => res!)));
};

export const getProductById = async (id: string | any): Promise<DBProduct | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const product = await Product.findById(objId);
  return formatProduct(product);
};

export const updateProduct = async (
  id: string | any,
  data: {
    name: string;
    categoryId: string | any;
    materialType: string;
    price: number;
    discount: number;
    deliveryDays: number;
    description: string;
    careInstructions: string | null;
    stock: number;
    isActive: boolean;
  }
): Promise<{ affected: number }> => {
  const objId = toObjectId(id);
  if (!objId) return { affected: 0 };
  const catObjId = toObjectId(data.categoryId);

  const res = await Product.findByIdAndUpdate(objId, {
    name: data.name.trim(),
    categoryId: catObjId,
    materialType: data.materialType || 'Gold',
    price: Number(data.price),
    discount: Number(data.discount || 0),
    deliveryDays: Number(data.deliveryDays || 5),
    description: data.description || '',
    careInstructions: data.careInstructions || null,
    stock: Number(data.stock || 0),
    isActive: data.isActive,
  });

  return { affected: res ? 1 : 0 };
};

export const deleteProduct = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  // Soft delete
  await Product.findByIdAndUpdate(objId, { isActive: false });
};

export const updateStock = async (productId: string | any, delta: number): Promise<number> => {
  const objId = toObjectId(productId);
  if (!objId) return 0;
  const p = await Product.findByIdAndUpdate(
    objId,
    { $inc: { stock: delta } },
    { new: true }
  );
  return p?.stock ?? 0;
};
