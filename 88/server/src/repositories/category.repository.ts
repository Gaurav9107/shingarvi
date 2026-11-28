import { Category, ICategoryDoc } from '../models/Category';
import { toObjectId } from '../config/db';

export interface DBCategory {
  id: string;
  _id?: string;
  name: string;
  slug: string;
  parent_id: string | null;
  parentId?: string | null;
  image_url: string | null;
  imageUrl?: string | null;
  description: string | null;
  is_active: number;
  isActive?: boolean;
  created_at: Date;
  subcategory_count?: number;
  parent_name?: string;
}

const formatCategory = (cat: ICategoryDoc | null, extra?: { subcategory_count?: number; parent_name?: string }): DBCategory | null => {
  if (!cat) return null;
  const idStr = cat._id.toString();
  const parentIdStr = cat.parentId ? cat.parentId.toString() : null;
  return {
    id: idStr,
    _id: idStr,
    name: cat.name,
    slug: cat.slug,
    parent_id: parentIdStr,
    parentId: parentIdStr,
    image_url: cat.imageUrl || null,
    imageUrl: cat.imageUrl || null,
    description: cat.description || null,
    is_active: cat.isActive ? 1 : 0,
    isActive: cat.isActive,
    created_at: cat.createdAt,
    subcategory_count: extra?.subcategory_count ?? 0,
    parent_name: extra?.parent_name,
  };
};

// ── Top-level categories ────────────────────────────────────────────────────

export const createCategory = async (
  name: string,
  slug: string,
  imageUrl: string | null,
  description: string | null
): Promise<DBCategory> => {
  const cat = new Category({
    name: name.trim(),
    slug: (slug || name.toLowerCase().replace(/\s+/g, '-')).trim(),
    parentId: null,
    imageUrl: imageUrl || null,
    description: description || null,
    isActive: true,
  });
  await cat.save();
  return formatCategory(cat)!;
};

export const getCategories = async (): Promise<DBCategory[]> => {
  const categories = await Category.find({ parentId: null, isActive: true }).sort({ displayOrder: 1, name: 1 });
  return categories.map(c => formatCategory(c)!);
};

export const getCategoriesAdmin = async (): Promise<DBCategory[]> => {
  const parents = await Category.find({ parentId: null }).sort({ displayOrder: 1, createdAt: -1 });
  const counts = await Category.aggregate([
    { $match: { parentId: { $ne: null } } },
    { $group: { _id: '$parentId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map<string, number>();
  counts.forEach(c => countMap.set(c._id.toString(), c.count));

  return parents.map(c =>
    formatCategory(c, { subcategory_count: countMap.get(c._id.toString()) || 0 })!
  );
};

export const getCategoryById = async (id: string | any): Promise<DBCategory | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const cat = await Category.findById(objId);
  return formatCategory(cat);
};

export const updateCategory = async (
  id: string | any,
  name: string,
  slug: string,
  imageUrl: string | null,
  description: string | null,
  isActive: boolean
): Promise<DBCategory | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const cat = await Category.findByIdAndUpdate(
    objId,
    {
      name: name.trim(),
      slug: slug.trim(),
      imageUrl: imageUrl || null,
      description: description || null,
      isActive,
    },
    { new: true }
  );
  return formatCategory(cat);
};

export const deleteCategory = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  // Check if subcategories exist
  const subCount = await Category.countDocuments({ parentId: objId });
  if (subCount > 0) {
    throw new Error('Cannot delete category with existing subcategories');
  }
  await Category.findByIdAndDelete(objId);
};

// ── Subcategories ───────────────────────────────────────────────────────────

export const createSubcategory = async (
  name: string,
  slug: string,
  parentId: string | any,
  imageUrl: string | null,
  description: string | null
): Promise<DBCategory> => {
  const parentObjId = toObjectId(parentId);
  const sub = new Category({
    name: name.trim(),
    slug: (slug || name.toLowerCase().replace(/\s+/g, '-')).trim(),
    parentId: parentObjId,
    imageUrl: imageUrl || null,
    description: description || null,
    isActive: true,
  });
  await sub.save();
  return formatCategory(sub)!;
};

export const getSubcategories = async (parentId?: string | any): Promise<DBCategory[]> => {
  const parentObjId = parentId ? toObjectId(parentId) : null;
  const filter: any = {
    parentId: parentObjId ? parentObjId : { $ne: null },
    isActive: true,
  };
  const subs = await Category.find(filter).sort({ displayOrder: 1, name: 1 });
  return subs.map(s => formatCategory(s)!);
};

export const getSubcategoriesAdmin = async (): Promise<DBCategory[]> => {
  const subs = await Category.find({ parentId: { $ne: null } })
    .populate('parentId', 'name')
    .sort({ createdAt: -1 });

  return subs.map(s => {
    const parent = s.parentId as any;
    return formatCategory(s, { parent_name: parent?.name || '' })!;
  });
};

export const getSubcategoryById = async (id: string | any): Promise<DBCategory | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const sub = await Category.findById(objId).populate('parentId', 'name');
  if (!sub) return null;
  const parent = sub.parentId as any;
  return formatCategory(sub, { parent_name: parent?.name || '' });
};

export const updateSubcategory = async (
  id: string | any,
  name: string,
  slug: string,
  parentId: string | any,
  imageUrl: string | null,
  description: string | null,
  isActive: boolean
): Promise<DBCategory | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const parentObjId = toObjectId(parentId);
  const sub = await Category.findByIdAndUpdate(
    objId,
    {
      name: name.trim(),
      slug: slug.trim(),
      parentId: parentObjId,
      imageUrl: imageUrl || null,
      description: description || null,
      isActive,
    },
    { new: true }
  );
  return formatCategory(sub);
};

export const deleteSubcategory = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Category.findByIdAndDelete(objId);
};

export const getCategoryTree = async (): Promise<{ parents: DBCategory[]; children: DBCategory[] }> => {
  const parentsDocs = await Category.find({ parentId: null, isActive: true }).sort({ displayOrder: 1, name: 1 });
  const childrenDocs = await Category.find({ parentId: { $ne: null }, isActive: true }).sort({ displayOrder: 1, name: 1 });

  return {
    parents: parentsDocs.map(p => formatCategory(p)!),
    children: childrenDocs.map(c => formatCategory(c)!),
  };
};
