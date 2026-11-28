import { motion } from 'motion/react';
import { Truck, Clock, MapPin, Package, RefreshCw, AlertCircle, Phone, Mail } from 'lucide-react';
import { PageTransition } from '../components/ui/PageTransition';
import PolicyContent from '../components/PolicyContent';

/* ── Static content ─────────────────────────────────────────── */
const highlights = [
  {
    icon: Truck,
    title: 'Shadowfax Delivery',
    desc: 'Live serviceability and rate shown at checkout',
  },
  {
    icon: Clock,
    title: 'Live Shipping Rate',
    desc: 'Calculated for your pickup and delivery pincodes',
  },
  {
    icon: Package,
    title: 'Secure Packaging',
    desc: 'Every jewel packed with care',
  },
  {
    icon: RefreshCw,
    title: 'Easy Returns',
    desc: '7-day hassle-free return window',
  },
];

const sections = [
  {
    icon: Truck,
    title: '1. Shipping Coverage',
    content: `We ship across India to all major cities, towns, and pin codes serviceable by our courier partners. At this time, we do not offer international shipping.

If your pin code is not serviceable by standard delivery, we will contact you within 24 hours to explore alternate arrangements or process a full refund.`,
  },
  {
    icon: Clock,
    title: '2. Processing & Delivery Time',
    content: `Order Processing:
All orders are processed within 1–2 business days (Monday to Saturday, excluding public holidays) after payment confirmation.

Estimated Delivery:
Shadowfax delivery timelines depend on the destination and are confirmed after dispatch.

Please note that delivery timelines may vary during peak seasons, festive periods, or due to unforeseen logistical delays. We will keep you informed via email and SMS.`,
  },
  {
    icon: Package,
    title: '3. Shipping Charges',
    content: `Shadowfax calculates the prepaid shipping rate from the seller pickup pincode to your delivery pincode. The rate and applicable GST are shown during checkout before payment.

Delivery availability and shipping charges vary by pincode pair. We do not add hidden charges after order placement.`,
  },
  {
    icon: MapPin,
    title: '4. Order Tracking',
    content: `Once your order is dispatched, you will receive:
- A shipping confirmation email with your tracking number and courier partner details
- An SMS notification to your registered mobile number

You can track your order using the tracking number on the courier partner's website or through your SHINGARVI account under "My Orders."

Tracking information typically becomes active within 24 hours of dispatch.`,
  },
  {
    icon: AlertCircle,
    title: '5. Delayed or Lost Shipments',
    content: `If your order has not been delivered within the estimated timeframe, please:

1. Check the tracking status using your tracking number
2. Contact our support team at shingarvi.jewels@gmail.com or 79874 46068

We will investigate the issue with our courier partner and:
- Arrange a replacement shipment if the package is confirmed lost
- Provide a full refund if replacement is not feasible

We are not responsible for delays caused by natural disasters, government actions, strikes, or other force majeure events. However, we will do our best to keep you informed and resolve any issues promptly.`,
  },
  {
    icon: RefreshCw,
    title: '6. Returns & Exchanges',
    content: `We offer a 7-day return window from the date of delivery for eligible items.

Eligible for Return / Exchange:
- Items received in damaged or defective condition
- Items that are significantly different from what was ordered

Not Eligible for Return:
- Items that have been used, worn, or altered
- Items without original packaging or tags
- Customised or personalised orders
- Returns or exchanges will only be accepted if the customer records a complete unboxing video while opening the parcel. The video must clearly show the sealed packaging being opened and the product received. Requests without a valid unboxing video will not be accepted.

To initiate a return, please email us at shingarvi.jewels@gmail.com with your order number and photos of the item. We will guide you through the process within 24 hours.

Refunds are processed within 5–7 business days after we receive and inspect the returned item.`,
  },
  {
    icon: Package,
    title: '7. Packaging',
    content: `Every SHINGARVI order is carefully packed to ensure your jewellery arrives in perfect condition. We use:

- Sturdy jewellery boxes for individual pieces
- Bubble wrap or foam padding for fragile items
- Tamper-evident outer packaging for security

We are committed to reducing our packaging footprint and are gradually shifting to recyclable and eco-friendly materials. We encourage you to reuse or recycle our packaging.`,
  },
  {
    icon: AlertCircle,
    title: '8. Incorrect Address & Failed Deliveries',
    content: `Please double-check your delivery address before placing an order. SHINGARVI is not responsible for orders shipped to an incorrect address provided by the customer.

Failed Delivery Attempts:
Our courier partners typically make up to 3 delivery attempts. If all attempts are unsuccessful, the package may be returned to us. In such cases:
- We will notify you via email
- You may request re-shipment (additional shipping charges apply) or a refund of the product amount

Address changes after order placement cannot be guaranteed but may be accommodated if the order has not yet been dispatched. Please contact us immediately at shingarvi.jewels@gmail.com.`,
  },
  {
    icon: Phone,
    title: '9. Contact Us',
    content: `For any questions or concerns related to shipping, please reach out to our support team:

Email: shingarvi.jewels@gmail.com
Phone: 79874 46068
Working Hours: Monday to Saturday, 10:00 AM – 6:00 PM IST

Address:
SHINGARVI
Indore, Madhya Pradesh, India

We aim to respond to all queries within 24 business hours.`,
  },
];

/* ── Component ──────────────────────────────────────────────── */
const ShippingPolicy = () => {
  return (
    <PageTransition variant="slideUp">
      <div className="min-h-screen" style={{ background: 'var(--color-cream-50)' }}>

        {/* ── Hero Header ──────────────────────────────────────── */}
        <div
          className="relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, var(--color-brand-800) 0%, var(--color-brand-600) 60%, var(--color-brand-700) 100%)',
          }}
        >
          {/* Decorative background rings */}
          <div
            className="absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-10"
            style={{ background: 'var(--color-gold-400)' }}
          />
          <div
            className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full opacity-10"
            style={{ background: 'var(--color-brand-300)' }}
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="relative container mx-auto px-4 py-16 md:py-24 text-center"
          >
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest mb-5"
              style={{ background: 'rgba(201,169,110,0.20)', color: 'var(--color-gold-300)', border: '1px solid rgba(201,169,110,0.35)' }}
            >
              <Truck className="w-3.5 h-3.5" />
              SHINGARVI
            </div>

            <h1
              className="font-display text-4xl md:text-5xl font-bold mb-4 leading-tight"
              style={{ color: 'var(--color-cream-100)' }}
            >
              Shipping Policy
            </h1>
            <p className="text-base md:text-lg max-w-xl mx-auto leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)' }}>
              Everything you need to know about how we get your jewellery safely to your doorstep.
            </p>

            {/* Gradient underline */}
            <div
              className="mx-auto mt-6 h-1 w-24 rounded-full"
              style={{ background: 'linear-gradient(to right, var(--color-gold-400), var(--color-gold-300))' }}
            />
          </motion.div>
        </div>

        {/* ── Highlights strip ─────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="container mx-auto px-4 -mt-6 mb-14 relative z-10"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {highlights.map(({ icon: Icon, title, desc }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.07 }}
                className="rounded-2xl p-5 text-center shadow-sm"
                style={{
                  background: 'white',
                  border: '1px solid var(--color-brand-100)',
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-3"
                  style={{ background: 'var(--color-brand-50)' }}
                >
                  <Icon className="w-5 h-5" style={{ color: 'var(--color-brand-500)' }} />
                </div>
                <p className="font-display font-bold text-sm mb-1" style={{ color: 'var(--color-ink)' }}>
                  {title}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
                  {desc}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* ── Policy Sections ──────────────────────────────────── */}
        <div className="container mx-auto max-w-4xl px-4 pb-20">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ staggerChildren: 0.05 }}
            className="space-y-5 sm:space-y-6"
          >
            {sections.map(({ icon: Icon, title, content }, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="rounded-2xl bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-md sm:p-6 md:p-8"
                style={{ border: '1px solid var(--color-brand-100)' }}
              >
                {/* Section header */}
                <div className="mb-5 flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: 'linear-gradient(135deg, var(--color-brand-50), var(--color-brand-100))' }}
                  >
                    <Icon className="w-5 h-5" style={{ color: 'var(--color-brand-500)' }} />
                  </div>
                  <h2
                    className="min-w-0 break-words font-display text-lg font-bold leading-snug sm:text-xl"
                    style={{ color: 'var(--color-brand-700)' }}
                  >
                    {title}
                  </h2>
                </div>

                {/* Content paragraphs */}
                <PolicyContent content={content} color="var(--color-ink-secondary)" />
              </motion.div>
            ))}
          </motion.div>

          {/* ── Contact CTA ──────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-12 rounded-2xl p-5 text-center sm:p-6 md:p-8"
            style={{
              background: 'linear-gradient(135deg, var(--color-brand-800), var(--color-brand-900))',
              border: '1px solid var(--color-brand-700)',
            }}
          >
            <h3 className="font-display text-2xl font-bold mb-2" style={{ color: 'var(--color-cream-100)' }}>
              Still have questions?
            </h3>
            <p className="text-sm mb-6" style={{ color: 'rgba(255,255,255,0.65)' }}>
              Our team is happy to help with any shipping-related queries.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="mailto:shingarvi.jewels@gmail.com"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ background: 'var(--color-brand-500)', color: 'white', overflowWrap: 'anywhere' }}
              >
                <Mail className="w-4 h-4" />
                shingarvi.jewels@gmail.com
              </a>
              <a
                href="tel:+917987446068"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  color: 'var(--color-cream-100)',
                  border: '1px solid rgba(255,255,255,0.20)',
                }}
              >
                <Phone className="w-4 h-4" />
                79874 46068
              </a>
            </div>
          </motion.div>

          {/* Last Updated */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            className="text-center text-xs mt-8"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            Last Updated:{' '}
            {new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </motion.p>
        </div>
      </div>
    </PageTransition>
  );
};

export default ShippingPolicy;
