import mongoose, { Document, Schema } from 'mongoose';

export interface ISettingsDoc extends Document {
  logo: string;
  siteName: string;
  tagline?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  socialInstagram?: string | null;
  socialFacebook?: string | null;
  socialTwitter?: string | null;
  websiteCouponId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettingsDoc>(
  {
    logo: { type: String, default: '/logo.svg' },
    siteName: { type: String, default: 'Adaah Jewels' },
    tagline: { type: String, default: 'Elegance in Every Thread' },
    contactEmail: { type: String, default: null },
    contactPhone: { type: String, default: null },
    socialInstagram: { type: String, default: null },
    socialFacebook: { type: String, default: null },
    socialTwitter: { type: String, default: null },
    websiteCouponId: { type: Schema.Types.ObjectId, ref: 'Coupon', default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.site_name = ret.siteName;
        ret.contact_email = ret.contactEmail;
        ret.contact_phone = ret.contactPhone;
        ret.social_instagram = ret.socialInstagram;
        ret.social_facebook = ret.socialFacebook;
        ret.social_twitter = ret.socialTwitter;
        ret.updated_at = ret.updatedAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.site_name = ret.siteName;
        ret.contact_email = ret.contactEmail;
        ret.contact_phone = ret.contactPhone;
        ret.social_instagram = ret.socialInstagram;
        ret.social_facebook = ret.socialFacebook;
        ret.social_twitter = ret.socialTwitter;
        ret.updated_at = ret.updatedAt;
        return ret;
      },
    },
  }
);

SettingsSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Settings = mongoose.model<ISettingsDoc>('Settings', SettingsSchema);
