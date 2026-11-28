import mongoose, { Document, Schema } from 'mongoose';

export interface IOrderItem {
  id?: string;
  productId: mongoose.Types.ObjectId;
  quantity: number;
  price: number;
  productName?: string;
  image?: string;
}

export interface IShippingAddress {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface IOrderDoc extends Document {
  userId: mongoose.Types.ObjectId;
  items: IOrderItem[];
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  paymentMethod: string;
  paymentId?: string | null;
  razorpayOrderId?: string | null;
  deliveryOptionId?: any;
  shadowfaxAwbNumber?: string | null;
  shadowfaxClientOrderId?: string | null;
  shadowfaxStatus?: string | null;
  shadowfaxStatusId?: string | null;
  shadowfaxRemarks?: string | null;
  shadowfaxLocation?: string | null;
  shadowfaxEventAt?: Date | null;
  shippingAddress: IShippingAddress;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    productName: { type: String, default: '' },
    image: { type: String, default: '' },
  },
  {
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.product_id = ret.productId ? ret.productId.toString() : null;
        ret.product_name = ret.productName;
        ret.item_price = ret.price;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.product_id = ret.productId ? ret.productId.toString() : null;
        ret.product_name = ret.productName;
        ret.item_price = ret.price;
        return ret;
      },
    },
  }
);

const ShippingAddressSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrderDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [OrderItemSchema],
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
      index: true,
    },
    paymentMethod: { type: String, default: 'online' },
    paymentId: { type: String, default: null },
    razorpayOrderId: { type: String, default: null, index: true },
    deliveryOptionId: { type: Schema.Types.Mixed, default: null },
    shadowfaxAwbNumber: { type: String, default: null, index: true },
    shadowfaxClientOrderId: { type: String, default: null, index: true },
    shadowfaxStatus: { type: String, default: null },
    shadowfaxStatusId: { type: String, default: null },
    shadowfaxRemarks: { type: String, default: null },
    shadowfaxLocation: { type: String, default: null },
    shadowfaxEventAt: { type: Date, default: null },
    shippingAddress: { type: ShippingAddressSchema, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.user_id = ret.userId ? ret.userId.toString() : null;
        ret.total_amount = ret.totalAmount;
        ret.payment_method = ret.paymentMethod;
        ret.payment_id = ret.paymentId;
        ret.razorpay_order_id = ret.razorpayOrderId;
        ret.shadowfax_awb_number = ret.shadowfaxAwbNumber;
        ret.shadowfax_client_order_id = ret.shadowfaxClientOrderId;
        ret.shadowfax_status = ret.shadowfaxStatus;
        ret.shadowfax_status_id = ret.shadowfaxStatusId;
        ret.shadowfax_remarks = ret.shadowfaxRemarks;
        ret.shadowfax_location = ret.shadowfaxLocation;
        ret.shadowfax_event_at = ret.shadowfaxEventAt;
        ret.shipping_name = ret.shippingAddress?.name || '';
        ret.shipping_phone = ret.shippingAddress?.phone || '';
        ret.shipping_address = ret.shippingAddress?.address || '';
        ret.shipping_city = ret.shippingAddress?.city || '';
        ret.shipping_state = ret.shippingAddress?.state || '';
        ret.shipping_pincode = ret.shippingAddress?.pincode || '';
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        ret.user_id = ret.userId ? ret.userId.toString() : null;
        ret.total_amount = ret.totalAmount;
        ret.payment_method = ret.paymentMethod;
        ret.payment_id = ret.paymentId;
        ret.razorpay_order_id = ret.razorpayOrderId;
        ret.shadowfax_awb_number = ret.shadowfaxAwbNumber;
        ret.shadowfax_client_order_id = ret.shadowfaxClientOrderId;
        ret.shadowfax_status = ret.shadowfaxStatus;
        ret.shadowfax_status_id = ret.shadowfaxStatusId;
        ret.shadowfax_remarks = ret.shadowfaxRemarks;
        ret.shadowfax_location = ret.shadowfaxLocation;
        ret.shadowfax_event_at = ret.shadowfaxEventAt;
        ret.shipping_name = ret.shippingAddress?.name || '';
        ret.shipping_phone = ret.shippingAddress?.phone || '';
        ret.shipping_address = ret.shippingAddress?.address || '';
        ret.shipping_city = ret.shippingAddress?.city || '';
        ret.shipping_state = ret.shippingAddress?.state || '';
        ret.shipping_pincode = ret.shippingAddress?.pincode || '';
        ret.created_at = ret.createdAt;
        return ret;
      },
    },
  }
);

OrderSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

export const Order = mongoose.model<IOrderDoc>('Order', OrderSchema);

