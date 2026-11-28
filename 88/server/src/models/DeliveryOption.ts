import mongoose, { Document, Schema } from 'mongoose';

export interface IDeliveryOptionDoc extends Document {
  name: string;
  priceCents: number;
  price: number;
  estimatedDays: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DeliveryOptionSchema = new Schema<IDeliveryOptionDoc>(
  {
    name: { type: String, required: true },
    priceCents: { type: Number, required: true },
    price: { type: Number, required: true },
    estimatedDays: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.price_cents = ret.priceCents;
        ret.estimated_days = ret.estimatedDays;
        ret.is_active = ret.isActive ? 1 : 0;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.price_cents = ret.priceCents;
        ret.estimated_days = ret.estimatedDays;
        ret.is_active = ret.isActive ? 1 : 0;
        return ret;
      },
    },
  }
);

DeliveryOptionSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const DeliveryOption = mongoose.model<IDeliveryOptionDoc>('DeliveryOption', DeliveryOptionSchema);

