import { Banner, IBannerDoc } from '../models/Banner';
import { toObjectId } from '../config/db';

export interface DBBanner {
  id: string;
  _id?: string;
  title: string;
  image_url: string;
  imageUrl?: string;
  link: string | null;
  position: 'hero' | 'sidebar' | 'footer' | 'category' | 'story';
  display_order: number;
  displayOrder?: number;
  is_active: number;
  isActive?: boolean;
  created_at: Date;
}

const formatBanner = (doc: IBannerDoc | null): DBBanner | null => {
  if (!doc) return null;
  const idStr = doc._id.toString();
  return {
    id: idStr,
    _id: idStr,
    title: doc.title,
    image_url: doc.imageUrl,
    imageUrl: doc.imageUrl,
    link: doc.link || null,
    position: doc.position,
    display_order: doc.displayOrder,
    displayOrder: doc.displayOrder,
    is_active: doc.isActive ? 1 : 0,
    isActive: doc.isActive,
    created_at: doc.createdAt,
  };
};

export const createBanner = async (data: {
  title: string;
  imageUrl: string;
  link: string | null;
  position: 'hero' | 'sidebar' | 'footer' | 'category' | 'story';
  displayOrder: number;
  isActive: boolean;
}): Promise<DBBanner> => {
  const banner = new Banner({
    title: data.title.trim(),
    imageUrl: data.imageUrl.trim(),
    link: data.link ? data.link.trim() : null,
    position: data.position,
    displayOrder: Number(data.displayOrder || 0),
    isActive: data.isActive,
  });
  await banner.save();
  return formatBanner(banner)!;
};

export const getBanners = async (position?: string): Promise<DBBanner[]> => {
  const query: any = { isActive: true };
  if (position && position.trim()) {
    query.position = position.trim();
  }
  const banners = await Banner.find(query).sort({ displayOrder: 1, createdAt: -1 });
  return banners.map(b => formatBanner(b)!);
};

export const getBannersAdmin = async (): Promise<DBBanner[]> => {
  const banners = await Banner.find().sort({ displayOrder: 1, createdAt: -1 });
  return banners.map(b => formatBanner(b)!);
};

export const getBannerById = async (id: string | any): Promise<DBBanner | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const banner = await Banner.findById(objId);
  return formatBanner(banner);
};

export const updateBanner = async (
  id: string | any,
  data: {
    title: string;
    imageUrl: string;
    link: string | null;
    position: 'hero' | 'sidebar' | 'footer' | 'category' | 'story';
    displayOrder: number;
    isActive: boolean;
  }
): Promise<DBBanner | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;

  const banner = await Banner.findByIdAndUpdate(
    objId,
    {
      title: data.title.trim(),
      imageUrl: data.imageUrl.trim(),
      link: data.link ? data.link.trim() : null,
      position: data.position,
      displayOrder: Number(data.displayOrder || 0),
      isActive: data.isActive,
    },
    { new: true }
  );

  return formatBanner(banner);
};

export const deleteBanner = async (id: string | any): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Banner.findByIdAndDelete(objId);
};
