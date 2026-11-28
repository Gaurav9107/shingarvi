import { Settings, ISettingsDoc } from '../models/Settings';
import { toObjectId } from '../config/db';

export interface DBSiteSettings {
  id: string;
  _id?: string;
  logo: string;
  site_name: string;
  siteName?: string;
  tagline: string | null;
  contact_email: string | null;
  contactEmail?: string | null;
  contact_phone: string | null;
  contactPhone?: string | null;
  social_instagram: string | null;
  socialInstagram?: string | null;
  social_facebook: string | null;
  socialFacebook?: string | null;
  social_twitter: string | null;
  socialTwitter?: string | null;
  website_coupon_id: string | null;
  updated_at: Date;
}

const formatSettings = (doc: ISettingsDoc | null): DBSiteSettings | null => {
  if (!doc) return null;
  const idStr = doc._id.toString();
  return {
    id: idStr,
    _id: idStr,
    logo: doc.logo,
    site_name: doc.siteName,
    siteName: doc.siteName,
    tagline: doc.tagline || null,
    contact_email: doc.contactEmail || null,
    contactEmail: doc.contactEmail || null,
    contact_phone: doc.contactPhone || null,
    contactPhone: doc.contactPhone || null,
    social_instagram: doc.socialInstagram || null,
    socialInstagram: doc.socialInstagram || null,
    social_facebook: doc.socialFacebook || null,
    socialFacebook: doc.socialFacebook || null,
    social_twitter: doc.socialTwitter || null,
    socialTwitter: doc.socialTwitter || null,
    website_coupon_id: doc.websiteCouponId?.toString() || null,
    updated_at: doc.updatedAt,
  };
};

export const getSiteSettings = async (): Promise<DBSiteSettings | null> => {
  const doc = await Settings.findOne();
  return formatSettings(doc);
};

export const upsertSiteSettings = async (data: {
  logo: string;
  siteName: string;
  tagline?: string;
  contactEmail?: string;
  contactPhone?: string;
  socialInstagram?: string;
  socialFacebook?: string;
  socialTwitter?: string;
}): Promise<DBSiteSettings> => {
  const doc = await Settings.findOneAndUpdate(
    {},
    {
      logo: data.logo || '/logo.svg',
      siteName: data.siteName || 'Adaah Jewels',
      tagline: data.tagline || '',
      contactEmail: data.contactEmail || null,
      contactPhone: data.contactPhone || null,
      socialInstagram: data.socialInstagram || null,
      socialFacebook: data.socialFacebook || null,
      socialTwitter: data.socialTwitter || null,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return formatSettings(doc)!;
};

export const getSelectedWebsiteCouponId = async (): Promise<string | null> => {
  const settings = await Settings.findOne().select('websiteCouponId');
  return settings?.websiteCouponId?.toString() || null;
};

export const setSelectedWebsiteCouponId = async (couponId: string | null): Promise<string | null> => {
  const websiteCouponId = couponId ? toObjectId(couponId) : null;
  if (couponId && !websiteCouponId) {
    throw new Error('Invalid coupon ID');
  }

  const settings = await Settings.findOneAndUpdate(
    {},
    { $set: { websiteCouponId } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).select('websiteCouponId');

  return settings?.websiteCouponId?.toString() || null;
};
