import mongoose, { Document, Schema } from 'mongoose';

export interface ICategoryDoc extends Document {
  name: string;
  slug: string;
  parentId?: mongoose.Types.ObjectId | null;
  imageUrl?: string | null;
  description?: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategoryDoc>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    imageUrl: { type: String, default: null },
    description: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.parent_id = ret.parentId ? ret.parentId.toString() : null;
        ret.image_url = ret.imageUrl;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.parent_id = ret.parentId ? ret.parentId.toString() : null;
        ret.image_url = ret.imageUrl;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

CategorySchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Category = mongoose.model<ICategoryDoc>('Category', CategorySchema);

