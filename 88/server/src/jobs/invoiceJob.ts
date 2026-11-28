import Bull from 'bull';
import { getOrderById } from '../repositories/order.repository';
import { getUserById } from '../repositories/user.repository';
import { generateInvoicePDF } from '../services/invoiceService';
import { sendInvoiceEmail } from '../services/emailService';

const redisConfig = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
};

export const invoiceQueue = new Bull('invoices', { redis: redisConfig as any });

// ── Job processor ─────────────────────────────────────────────────────────────
// Receives: { orderId: number, email?: string | null }
// Fetches full order + user from DB, generates PDF, emails it.
// ─────────────────────────────────────────────────────────────────────────────
invoiceQueue.process(async (job: any) => {
  const { orderId, email: overrideEmail } = job.data || {};

  if (!orderId) {
    throw new Error(`Invoice job: invalid orderId="${orderId}"`);
  }

  // ── 1. Fetch full order + items from DB ────────────────────────────────────
  const result = await getOrderById(String(orderId));
  if (!result) {
    throw new Error(`Invoice job: order ${orderId} not found in DB`);
  }
  const { order, items } = result;

  // ── 2. Fetch customer details ──────────────────────────────────────────────
  const user = await getUserById(String(order.user_id));
  if (!user) {
    throw new Error(`Invoice job: user ${order.user_id} not found for order ${orderId}`);
  }

  const recipientEmail = overrideEmail || user.email;
  if (!recipientEmail) {
    throw new Error(`Invoice job: no email address for order ${orderId}`);
  }

  // ── 3. Build InvoiceData ───────────────────────────────────────────────────
  const invoiceItems = items.map(i => ({
    productName: i.product_name || 'Product',
    quantity:    i.quantity,
    price:       i.price,
  }));

  const subtotal     = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0);
  // const tax       = subtotal * 0.18;          // GST tax commented out per requirement
  const tax          = 0;
  const shippingCost = Number(order.total_amount ? Math.max(0, Number(order.total_amount) - subtotal) : 100);
  const total        = Number(order.total_amount || (subtotal + shippingCost));

  const invoiceData = {
    orderId:         String(order.id),
    orderDate:       order.created_at ? new Date(order.created_at) : new Date(),
    customerName:    user.name || 'Customer',
    customerEmail:   user.email || '',
    customerPhone:   user.phone || 'N/A',
    shippingAddress: {
      address: `${order.shipping_name}, ${order.shipping_phone}, ${order.shipping_address}`,
      city:    order.shipping_city,
      state:   order.shipping_state,
      pincode: order.shipping_pincode,
    },
    items:           invoiceItems,
    subtotal,
    tax,
    shippingCost,
    total,
    paymentMethod:   order.payment_method || 'Online',
  };

  // ── 4. Generate PDF ────────────────────────────────────────────────────────
  const pdfBuffer = await generateInvoicePDF(invoiceData);

  // ── 5. Email the invoice ───────────────────────────────────────────────────
  await sendInvoiceEmail(recipientEmail, user.name, String(order.id), pdfBuffer);

  console.log(`Invoice job: email sent to ${recipientEmail} for order ${orderId}`);
  return { ok: true, orderId, email: recipientEmail };
});

// ── Enqueue helper ─────────────────────────────────────────────────────────────
// Called by POST /api/orders/:id/send-invoice
// email is optional — if omitted the job will use the order owner's email from DB
// ─────────────────────────────────────────────────────────────────────────────
export const enqueueInvoice = (orderId: number, email?: string | null) => {
  return invoiceQueue.add(
    { orderId, email: email ?? null },
    {
      attempts:  3,                     // retry up to 3 times on failure
      backoff:   { type: 'exponential', delay: 5000 }, // 5s, 10s, 20s
      removeOnComplete: true,
      removeOnFail:     false,          // keep failed jobs for inspection
    }
  );
};
