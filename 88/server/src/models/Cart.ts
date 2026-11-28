import mongoose, { Document, Schema } from 'mongoose';

export interface ICartItemDoc {
  productId: mongoose.Types.ObjectId;
  quantity: number;
}

export interface ICartDoc extends Document {
  userId: mongoose.Types.ObjectId;
  items: ICartItemDoc[];
  createdAt: Date;
  updatedAt: Date;
}

const CartSchema = new Schema<ICartDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1, default: 1 },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Cart = mongoose.model<ICartDoc>('Cart', CartSchema);

