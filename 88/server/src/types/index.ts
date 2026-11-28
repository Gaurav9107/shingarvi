import { Request } from 'express';

export interface IUser {
  id: string;
  _id?: any;
  name: string;
  email: string;
  phone?: string | null;
  password?: string;
  role: 'customer' | 'admin';
  reset_password_token?: string | null;
  reset_password_expires?: Date | null;
  refresh_token?: string | null;
  created_at?: Date;
  createdAt?: Date;
}

export interface AuthRequest extends Request {
  user?: IUser;
}

export interface IProduct {
  id: string;
  _id?: any;
  name: string;
  category_id?: string;
  categoryId?: string;
  material_type?: string;
  materialType?: string;
  price: number;
  discount: number;
  delivery_days?: number;
  deliveryDays?: number;
  description: string;
  care_instructions?: string | null;
  careInstructions?: string | null;
  stock: number;
  is_active?: number;
  isActive?: boolean;
  created_at?: Date;
  createdAt?: Date;
  // joined / extra fields
  subcategory_name?: string;
  subcategory_image?: string;
  parent_category_id?: string;
  parent_category_name?: string;
  images?: string | string[];
}

export interface IOrder {
  id: string;
  _id?: any;
  user_id?: string;
  userId?: string;
  total_amount?: number;
  totalAmount?: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  payment_method?: string;
  paymentMethod?: string;
  payment_id?: string | null;
  paymentId?: string | null;
  razorpay_order_id?: string | null;
  razorpayOrderId?: string | null;
  shipping_name?: string;
  shipping_phone?: string;
  shipping_address?: string;
  shipping_city?: string;
  shipping_state?: string;
  shipping_pincode?: string;
  created_at?: Date;
  createdAt?: Date;
}
