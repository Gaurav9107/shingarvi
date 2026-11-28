import mongoose, { Document, Schema } from 'mongoose';

export interface IBannerDoc extends Document {
  title: string;
  imageUrl: string;
  link?: string | null;
  position: 'hero' | 'sidebar' | 'footer' | 'category' | 'story';
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BannerSchema = new Schema<IBannerDoc>(
  {
    title: { type: String, required: true, trim: true },
    imageUrl: { type: String, required: true, trim: true },
    link: { type: String, default: null, trim: true },
    position: {
      type: String,
      enum: ['hero', 'sidebar', 'footer', 'category', 'story'],
      default: 'hero',
      index: true,
    },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.image_url = ret.imageUrl;
        ret.display_order = ret.displayOrder;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.image_url = ret.imageUrl;
        ret.display_order = ret.displayOrder;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

BannerSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Banner = mongoose.model<IBannerDoc>('Banner', BannerSchema);

