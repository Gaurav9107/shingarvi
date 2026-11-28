import mongoose, { Document, Schema } from 'mongoose';

export interface IProductDoc extends Document {
  name: string;
  categoryId: mongoose.Types.ObjectId;
  materialType: string;
  price: number;
  discount: number;
  deliveryDays: number;
  description: string;
  careInstructions?: string | null;
  stock: number;
  images: string[];
  isActive: boolean;
  salesCount: number;
  totalRevenue: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProductDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    materialType: { type: String, default: 'Gold', trim: true, index: true },
    price: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    deliveryDays: { type: Number, default: 5, min: 0 },
    description: { type: String, default: '' },
    careInstructions: { type: String, default: null },
    stock: { type: Number, default: 0, min: 0 },
    images: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    salesCount: { type: Number, default: 0, index: true },
    totalRevenue: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.category_id = ret.categoryId ? ret.categoryId.toString() : null;
        ret.material_type = ret.materialType;
        ret.delivery_days = ret.deliveryDays;
        ret.care_instructions = ret.careInstructions;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.category_id = ret.categoryId ? ret.categoryId.toString() : null;
        ret.material_type = ret.materialType;
        ret.delivery_days = ret.deliveryDays;
        ret.care_instructions = ret.careInstructions;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

ProductSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Product = mongoose.model<IProductDoc>('Product', ProductSchema);

