import { Order, IOrderDoc } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { toObjectId } from '../config/db';

export interface DBOrder {
  id: string;
  _id?: string;
  user_id: string;
  userId?: string;
  total_amount: number;
  totalAmount?: number;
  payment_method: string;
  paymentMethod?: string;
  payment_id: string | null;
  paymentId?: string | null;
  razorpay_order_id: string | null;
  razorpayOrderId?: string | null;
  shadowfax_awb_number: string | null;
  shadowfax_client_order_id: string | null;
  shadowfax_status: string | null;
  shadowfax_status_id: string | null;
  shadowfax_remarks: string | null;
  shadowfax_location: string | null;
  shadowfax_event_at: Date | null;
  delivery_option_id?: any;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_pincode: string;
  created_at: Date;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  items?: DBOrderItem[];
}

export interface DBOrderItem {
  id: string;
  order_id: string;
  product_id: string;
  productId?: string;
  quantity: number;
  price: number;
  product_name?: string;
  subcategory_name?: string;
  images?: string;
}

export interface OrderItemInput {
  product_id: string | any;
  qty: number;
  price: number;
}

const formatOrder = (order: IOrderDoc | null, userObj?: any): { order: DBOrder; items: DBOrderItem[] } | null => {
  if (!order) return null;
  const orderIdStr = order._id.toString();
  const userIdStr = order.userId ? order.userId.toString() : '';

  const items: DBOrderItem[] = (order.items || []).map((it: any) => ({
    id: it._id ? it._id.toString() : orderIdStr,
    order_id: orderIdStr,
    product_id: it.productId ? it.productId.toString() : '',
    productId: it.productId ? it.productId.toString() : '',
    quantity: it.quantity,
    price: it.price,
    product_name: it.productName || 'Jewellery Item',
  }));

  const dbOrder: DBOrder = {
    id: orderIdStr,
    _id: orderIdStr,
    user_id: userIdStr,
    userId: userIdStr,
    total_amount: order.totalAmount,
    totalAmount: order.totalAmount,
    payment_method: order.paymentMethod,
    paymentMethod: order.paymentMethod,
    payment_id: order.paymentId || null,
    paymentId: order.paymentId || null,
    razorpay_order_id: order.razorpayOrderId || null,
    razorpayOrderId: order.razorpayOrderId || null,
    shadowfax_awb_number: order.shadowfaxAwbNumber || null,
    shadowfax_client_order_id: order.shadowfaxClientOrderId || null,
    shadowfax_status: order.shadowfaxStatus || null,
    shadowfax_status_id: order.shadowfaxStatusId || null,
    shadowfax_remarks: order.shadowfaxRemarks || null,
    shadowfax_location: order.shadowfaxLocation || null,
    shadowfax_event_at: order.shadowfaxEventAt || null,
    delivery_option_id: order.deliveryOptionId ?? null,
    status: order.status,
    shipping_name: order.shippingAddress?.name || '',
    shipping_phone: order.shippingAddress?.phone || '',
    shipping_address: order.shippingAddress?.address || '',
    shipping_city: order.shippingAddress?.city || '',
    shipping_state: order.shippingAddress?.state || '',
    shipping_pincode: order.shippingAddress?.pincode || '',
    created_at: order.createdAt,
    user_name: userObj?.name || '',
    user_email: userObj?.email || '',
    user_phone: userObj?.phone || '',
    items,
  };

  return { order: dbOrder, items };
};

export const createOrder = async (data: {
  userId: string | any;
  totalAmount: number;
  paymentMethod: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  items: OrderItemInput[];
}): Promise<{ order: DBOrder; items: DBOrderItem[] }> => {
  const userObjId = toObjectId(data.userId);

  // Fetch product details for item snapshots and update stock/sales
  const populatedItems = await Promise.all(
    data.items.map(async item => {
      const pObjId = toObjectId(item.product_id);
      let productName = 'Jewellery Product';
      let image = '';

      if (pObjId) {
        const product = await Product.findById(pObjId);
        if (product) {
          productName = product.name;
          image = product.images?.[0] || '';
          // Decrement stock and increment salesCount
          await Product.findByIdAndUpdate(pObjId, {
            $inc: {
              stock: -Number(item.qty),
              salesCount: Number(item.qty),
              totalRevenue: Number(item.qty) * Number(item.price),
            },
          });
        }
      }

      return {
        productId: pObjId!,
        quantity: Number(item.qty),
        price: Number(item.price),
        productName,
        image,
      };
    })
  );

  const order = new Order({
    userId: userObjId,
    totalAmount: Number(data.totalAmount),
    paymentMethod: data.paymentMethod || 'online',
    shippingAddress: {
      name: data.shippingName,
      phone: data.shippingPhone,
      address: data.shippingAddress,
      city: data.shippingCity,
      state: data.shippingState,
      pincode: data.shippingPincode,
    },
    items: populatedItems,
    status: 'pending',
  });

  await order.save();
  const user = await User.findById(userObjId);
  return formatOrder(order, user)!;
};

export const getOrderById = async (
  id: string | any
): Promise<{ order: DBOrder; items: DBOrderItem[] } | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const order = await Order.findById(objId);
  if (!order) return null;
  const user = await User.findById(order.userId);
  return formatOrder(order, user);
};

export const getOrdersByUser = async (userId: string | any): Promise<any[]> => {
  const userObjId = toObjectId(userId);
  if (!userObjId) return [];

  const orders = await Order.find({ userId: userObjId }).sort({ createdAt: -1 });

  return orders.map(o => {
    const formatted = formatOrder(o)!;
    return {
      ...formatted.order,
      items: formatted.items,
    };
  });
};

export const getOrdersAdmin = async (): Promise<DBOrder[]> => {
  const orders = await Order.find()
    .populate('userId', 'name email phone')
    .sort({ createdAt: -1 });

  return orders.map(o => {
    const user = o.userId as any;
    const formatted = formatOrder(o, user)!;
    return {
      ...formatted.order,
      items: formatted.items,
    };
  });
};

export const updateOrderStatus = async (
  id: string | any,
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
): Promise<DBOrder | null> => {
  const objId = toObjectId(id);
  if (!objId) return null;
  const order = await Order.findByIdAndUpdate(objId, { status }, { new: true });
  if (!order) return null;
  const user = await User.findById(order.userId);
  return formatOrder(order, user)?.order || null;
};

export const updateOrderPayment = async (
  id: string | any,
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled',
  paymentMethod: string,
  paymentId: string,
  razorpayOrderId: string
): Promise<void> => {
  const objId = toObjectId(id);
  if (!objId) return;
  await Order.findByIdAndUpdate(objId, {
    status,
    paymentMethod,
    paymentId,
    razorpayOrderId,
  });
};

export const setDeliveryOption = async (
  orderId: string | any,
  deliveryOptionId: string | number | null
): Promise<void> => {
  const objId = toObjectId(orderId);
  if (!objId) return;
  await Order.findByIdAndUpdate(objId, { deliveryOptionId });
};
