import express from 'express';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../types';
import { updateOrderPayment, getOrderById } from '../repositories/order.repository';
import * as orderRepo from '../repositories/order.repository';
import { Order } from '../models/Order';
import { getUserCart, clearUserCart, CartItem } from './cart';
import { getUserById } from '../repositories/user.repository';
import { generateInvoicePDF } from '../services/invoiceService';
import { sendInvoiceEmail } from '../services/emailService';
import * as couponRepo from '../repositories/coupon.repository';
import { getForwardRate } from '../services/shadowfax.service';
import { bookShadowfaxOrder } from '../services/shadowfaxOrder.service';

const router = express.Router();

type DeliveryMethod = 'shadowfax';

interface PaymentSession {
  userId: string;
  amountPaise: number;
  currency: string;
  items: CartItem[];
  shippingAddress: Record<string, string>;
  deliveryMethod: DeliveryMethod;
  couponCode?: string;
  couponDiscount: number;
  orderId?: string;
  paymentId?: string;
}

const paymentSessions = new Map<string, PaymentSession>();

const findExistingPaymentOrder = async (razorpayOrderId: string, paymentId: string) => {
  const doc = await Order.findOne({
    $or: [{ razorpayOrderId }, { paymentId }],
  });
  if (!doc) return undefined;
  return { id: doc._id.toString(), payment_id: doc.paymentId || null };
};

// Lazy-load Razorpay instance to avoid errors if credentials are missing
let razorpay: Razorpay | null = null;

const getRazorpayInstance = (): Razorpay | null => {
  if (razorpay) return razorpay;

  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    console.warn('Razorpay credentials are not configured; online payments are unavailable.');
    return null;
  }

  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

  return razorpay;
};

// ── POST /api/payment/create-order ────────────────────────────────────────────
router.post('/create-order', authenticate, async (req: AuthRequest, res) => {
  const razorpayInstance = getRazorpayInstance();
  if (!razorpayInstance) {
    return res.status(503).json({ message: 'Payment service is not configured' });
  }
  try {
    const { shippingAddress } = req.body;
    if (!shippingAddress || typeof shippingAddress !== 'object') {
      return res.status(400).json({ message: 'Shipping address is required' });
    }
    const requestedDeliveryMethod: unknown = req.body.deliveryMethod;
    if (requestedDeliveryMethod !== 'shadowfax') {
      return res.status(400).json({ message: 'A valid delivery method is required' });
    }
    const deliveryMethod: DeliveryMethod = requestedDeliveryMethod;
    const destinationPincode = shippingAddress.pincode;
    if (typeof destinationPincode !== 'string' || !/^\d{6}$/.test(destinationPincode)) {
      return res.status(400).json({ message: 'A valid 6-digit delivery pincode is required' });
    }
    const shippingQuote: any = await getForwardRate(destinationPincode);
    if (shippingQuote?.message !== 'Success' || shippingQuote?.shipping_rate == null || shippingQuote?.gst == null) {
      return res.status(422).json({ message: shippingQuote?.message || 'Shadowfax shipping is unavailable for this pincode' });
    }
    const shipping = Number(shippingQuote.shipping_rate) + Number(shippingQuote.gst);
    if (!Number.isFinite(shipping) || shipping < 0) {
      return res.status(502).json({ message: 'Shadowfax returned an invalid shipping rate' });
    }
    const cartItems = await getUserCart(req.user!.id);
    const items = cartItems.map(item => ({ ...item }));
    if (!items.length) return res.status(400).json({ message: 'Your cart is empty' });
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return res.status(400).json({ message: 'Cart subtotal is invalid' });
    }
    let couponCode: string | undefined;
    let couponDiscount = 0;
    if (typeof req.body.couponCode === 'string' && req.body.couponCode.trim()) {
      const coupon = await couponRepo.getCouponByCode(req.body.couponCode, req.user!.id);
      if (!coupon) {
        return res.status(400).json({ message: 'Coupon is unavailable or you are not eligible to use it' });
      }
      const rawDiscount = coupon.discount_type === 'percentage'
        ? subtotal * coupon.discount_value / 100
        : coupon.discount_value;
      couponDiscount = Math.round(Math.min(subtotal, rawDiscount) * 100) / 100;
      couponCode = coupon.code;
    }
    const amountPaise = Math.round((subtotal + shipping - couponDiscount) * 100);
    const rzpOrder = await razorpayInstance.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `cart_${String(req.user!.id).substring(0, 10)}_${Date.now()}`,
    });
    if (couponCode) {
      const reserved = await couponRepo.reserveCouponUse(
        couponCode,
        req.user!.id,
        rzpOrder.id,
        couponDiscount
      );
      if (!reserved) {
        return res.status(409).json({ message: 'Coupon has already been used or is no longer available' });
      }
    }
    paymentSessions.set(rzpOrder.id, {
      userId: req.user!.id,
      amountPaise,
      currency: 'INR',
      items,
      shippingAddress,
      deliveryMethod,
      couponCode,
      couponDiscount,
    });
    return res.json({ ...rzpOrder, amount: amountPaise, currency: 'INR', couponDiscount });
  } catch (error: any) {
    console.error('Razorpay order creation error:', error);
    res.status(500).json({ message: 'Failed to create payment order', error: error.message });
  }
});

// ── POST /api/payment/verify-payment ─────────────────────────────────────────
router.post('/verify-payment', authenticate, async (req: AuthRequest, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(400).json({ success: false, message: 'Incomplete payment details' });
    }
    const expectedSign = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    const validSignature = expectedSign.length === razorpay_signature.length &&
      crypto.timingSafeEqual(Buffer.from(expectedSign), Buffer.from(razorpay_signature));
    if (!validSignature) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }
    const razorpayInstance = getRazorpayInstance();
    if (!razorpayInstance) {
      return res.status(503).json({ success: false, message: 'Payment service is not configured' });
    }
    const razorpayPayment = await razorpayInstance.payments.fetch(razorpay_payment_id);
    if (razorpayPayment.order_id !== razorpay_order_id ||
        Number(razorpayPayment.amount) <= 0 ||
        razorpayPayment.status !== 'captured') {
      return res.status(400).json({ success: false, message: 'Payment details do not match the Razorpay order' });
    }
    const session = paymentSessions.get(razorpay_order_id);
    if (!session || session.userId !== req.user!.id) {
      return res.status(403).json({ success: false, message: 'Payment session not found or expired' });
    }
    if (session.orderId) {
      try { await bookShadowfaxOrder(session.orderId); }
      catch (shadowfaxError: any) { console.error(`Shadowfax shipment retry failed for order ${session.orderId}:`, shadowfaxError.message); }
      return res.json({ success: true, orderId: session.orderId, paymentId: session.paymentId });
    }
    if (Number(razorpayPayment.amount) !== session.amountPaise || razorpayPayment.currency !== session.currency) {
      return res.status(400).json({ success: false, message: 'Payment amount does not match the checkout total' });
    }
    const existing = await findExistingPaymentOrder(razorpay_order_id, razorpay_payment_id);
    if (existing) {
      if (session.couponCode) {
        await couponRepo.redeemCouponUse(razorpay_order_id, session.userId, existing.id);
        await couponRepo.attachCouponOrderId(razorpay_order_id, session.userId, existing.id);
      }
      session.orderId = existing.id;
      session.paymentId = existing.payment_id || razorpay_payment_id;
      await clearUserCart(session.userId);
      try { await bookShadowfaxOrder(existing.id); }
      catch (shadowfaxError: any) { console.error(`Shadowfax shipment retry failed for order ${existing.id}:`, shadowfaxError.message); }
      return res.json({ success: true, orderId: existing.id, paymentId: session.paymentId });
    }
    let couponRedeemed = false;
    if (session.couponCode) {
      couponRedeemed = await couponRepo.redeemCouponUse(razorpay_order_id, session.userId, null);
      if (!couponRedeemed) {
        return res.status(409).json({
          success: false,
          message: 'Coupon reservation expired; contact support with your payment reference',
        });
      }
    }

    let order: Awaited<ReturnType<typeof orderRepo.createOrder>>['order'];
    try {
      ({ order } = await orderRepo.createOrder({
        userId: session.userId,
        totalAmount: session.amountPaise / 100,
        paymentMethod: 'online',
        shippingName: session.shippingAddress.name,
        shippingPhone: session.shippingAddress.phone,
        shippingAddress: session.shippingAddress.address,
        shippingCity: session.shippingAddress.city,
        shippingState: session.shippingAddress.state,
        shippingPincode: session.shippingAddress.pincode,
        items: session.items.map(item => ({ product_id: item.productId, qty: item.quantity, price: item.price })),
      }));
      await orderRepo.setDeliveryOption(order.id, session.deliveryMethod);
    } catch (error) {
      if (couponRedeemed) {
        await couponRepo.releaseCouponReservation(razorpay_order_id, session.userId, true);
      }
      throw error;
    }
    if (session.couponCode) {
      await couponRepo.attachCouponOrderId(razorpay_order_id, session.userId, order.id);
    }
    await updateOrderPayment(order.id, 'confirmed', 'online', razorpay_payment_id, razorpay_order_id);
    session.orderId = order.id;
    session.paymentId = razorpay_payment_id;
    await clearUserCart(session.userId);
    let shadowfaxAwb: string | null = null;
    try {
      await Order.findByIdAndUpdate(order.id, {
        shadowfaxClientOrderId: order.id,
        shadowfaxStatus: 'booking_pending',
        shadowfaxEventAt: new Date(),
      });
      shadowfaxAwb = await bookShadowfaxOrder(order.id);
    } catch (shadowfaxError: any) {
      const message = String(shadowfaxError?.message || 'Shadowfax booking failed').slice(0, 500);
      console.error(`Shadowfax shipment booking failed for order ${order.id}:`, message);
    }
    return res.json({
      success: true,
      message: 'Payment verified successfully',
      orderId: order.id,
      paymentId: razorpay_payment_id,
      shadowfax: shadowfaxAwb ? { status: 'booked', awb: shadowfaxAwb } : { status: 'booking_failed' },
    });
  } catch (error: any) {
    console.error('Payment verification error:', error);
    res.status(500).json({ message: 'Payment verification failed', error: error.message });
  }
});

// ── POST /api/payment/webhook ─────────────────────────────────────────────────
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return res.status(503).json({ message: 'Webhook verification is not configured' });
    } else {
      const receivedSignature = req.headers['x-razorpay-signature'] as string;
      if (!receivedSignature) {
        return res.status(400).json({ message: 'Missing webhook signature' });
      }

      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(req.body)
        .digest('hex');

      if (receivedSignature !== expectedSignature) {
        console.error('Razorpay webhook: invalid signature');
        return res.status(400).json({ message: 'Invalid webhook signature' });
      }
    }

    let event: any;
    try {
      event = JSON.parse(req.body.toString());
    } catch {
      return res.status(400).json({ message: 'Invalid JSON body' });
    }

    const eventType: string = event?.event;
    console.log(`Razorpay webhook received: ${eventType}`);

    if (eventType === 'payment.captured') {
      const payment = event?.payload?.payment?.entity;
      if (!payment) return res.status(200).json({ received: true });

      const razorpayOrderId = payment.order_id as string;
      const razorpayPaymentId = payment.id as string;

      try {
        const orderDoc = await Order.findOne({ razorpayOrderId });
        if (!orderDoc) {
          console.warn(`Webhook: No DB order found for razorpay_order_id=${razorpayOrderId}`);
          return res.status(200).json({ received: true });
        }

        if (orderDoc.status !== 'pending') {
          console.log(`Webhook: Order ${orderDoc._id} already ${orderDoc.status}, skipping update.`);
          return res.status(200).json({ received: true });
        }

        await updateOrderPayment(
          orderDoc._id.toString(),
          'confirmed',
          'online',
          razorpayPaymentId,
          razorpayOrderId
        );
        console.log(`Webhook: Order ${orderDoc._id} confirmed via webhook (payment ${razorpayPaymentId})`);

        setImmediate(async () => {
          try {
            const user = await getUserById(orderDoc.userId.toString());
            if (!user?.email) return;

            const result = await getOrderById(orderDoc._id.toString());
            if (!result) return;

            const { order, items } = result;
            const invoiceItems = items.map(i => ({
              productName: i.product_name || 'Product',
              quantity: i.quantity,
              price: i.price,
            }));
            const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
            const tax = 0;
            const shippingCost = 100;

            const pdfBuffer = await generateInvoicePDF({
              orderId: String(order.id),
              orderDate: order.created_at,
              customerName: user.name,
              customerEmail: user.email,
              customerPhone: user.phone || 'N/A',
              shippingAddress: {
                address: `${order.shipping_name}, ${order.shipping_phone}, ${order.shipping_address}`,
                city: order.shipping_city,
                state: order.shipping_state,
                pincode: order.shipping_pincode,
              },
              items: invoiceItems,
              subtotal,
              tax,
              shippingCost,
              total: subtotal + tax + shippingCost,
              paymentMethod: order.payment_method,
            });

            await sendInvoiceEmail(user.email, user.name, String(order.id), pdfBuffer);
            console.log(`Webhook: Invoice emailed to ${user.email} for order ${order.id}`);
          } catch (invoiceErr) {
            console.error('Webhook: Failed to send invoice email', invoiceErr);
          }
        });
      } catch (err) {
        console.error('Webhook: Failed to process payment.captured', err);
      }

      return res.status(200).json({ received: true });
    }

    if (eventType === 'payment.failed') {
      const payment = event?.payload?.payment?.entity;
      const razorpayOrderId = payment?.order_id;
      console.warn(`Webhook: payment.failed for razorpay_order_id=${razorpayOrderId}`, payment?.error_description);
      return res.status(200).json({ received: true });
    }

    return res.status(200).json({ received: true });
  }
);

// ── GET /api/payment/key ──────────────────────────────────────────────────────
router.get('/key', (_req, res) => {
  if (!process.env.RAZORPAY_KEY_ID) return res.status(503).json({ message: 'Payment service is not configured' });
  res.json({ key: process.env.RAZORPAY_KEY_ID });
});

export default router;
