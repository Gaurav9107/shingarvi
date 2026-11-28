import mongoose, { Document, Schema } from 'mongoose';

interface ICouponUsage {
  userId: mongoose.Types.ObjectId;
  paymentOrderId: string;
  orderId?: string | null;
  status: 'pending' | 'redeemed';
  discountAmount: number;
  usedAt?: Date | null;
  createdAt: Date;
}

export interface ICouponDoc extends Document {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxUses?: number | null;
  usedCount: number;
  oneTimePerUser: boolean;
  newUsersOnly: boolean;
  usageHistory: ICouponUsage[];
  validFrom?: Date | null;
  validTo?: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CouponSchema = new Schema<ICouponDoc>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    maxUses: { type: Number, default: null },
    usedCount: { type: Number, default: 0 },
    oneTimePerUser: { type: Boolean, default: false },
    newUsersOnly: { type: Boolean, default: false },
    usageHistory: [{
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      paymentOrderId: { type: String, required: true },
      orderId: { type: String, default: null },
      status: { type: String, enum: ['pending', 'redeemed'], required: true },
      discountAmount: { type: Number, required: true, min: 0 },
      usedAt: { type: Date, default: null },
      createdAt: { type: Date, default: Date.now },
    }],
    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.discount_type = ret.discountType;
        ret.discount_value = ret.discountValue;
        ret.max_uses = ret.maxUses;
        ret.used_count = ret.usedCount;
        ret.one_time_per_user = ret.oneTimePerUser;
        ret.valid_from = ret.validFrom;
        ret.valid_to = ret.validTo;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.discount_type = ret.discountType;
        ret.discount_value = ret.discountValue;
        ret.max_uses = ret.maxUses;
        ret.used_count = ret.usedCount;
        ret.one_time_per_user = ret.oneTimePerUser;
        ret.valid_from = ret.validFrom;
        ret.valid_to = ret.validTo;
        ret.is_active = ret.isActive ? 1 : 0;
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

CouponSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Coupon = mongoose.model<ICouponDoc>('Coupon', CouponSchema);
