import { Heart, Globe, Truck, Headphones } from 'lucide-react';

const badges = [
  { icon: Heart,      title: 'Crafted in India',       desc: 'Supporting local artisans since day one' },
  { icon: Globe,      title: 'Worldwide Shipping',     desc: 'Delivering luxury globally' },
  { icon: Truck,      title: 'Free Delivery',          desc: 'On all orders above ₹2,999' },
  { icon: Headphones, title: 'Premium Support',        desc: 'Dedicated customer care 24/7' },
];

const TrustBadges = () => (
  <section className="py-14" style={{ background: 'var(--color-brand-700)' }}>
    <div className="container mx-auto px-4 lg:px-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px" style={{ background: 'rgba(255,255,255,0.08)' }}>
        {badges.map((b, i) => {
          const Icon = b.icon;
          return (
            <div
              key={i}
              className="flex flex-col items-center text-center py-10 px-6"
              style={{ background: 'var(--color-brand-700)' }}
            >
              <div
                className="w-12 h-12 flex items-center justify-center mb-5"
                style={{
                  border: '1px solid rgba(214,180,106,0.30)',
                  background: 'rgba(214,180,106,0.08)',
                }}
              >
                <Icon className="w-5 h-5" style={{ color: 'var(--color-gold-400)' }} />
              </div>
              <h3
                className="mb-1.5"
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: '0.625rem',
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'var(--color-cream-100)',
                }}
              >
                {b.title}
              </h3>
              <p
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: '0.8125rem',
                  color: 'rgba(255,255,255,0.55)',
                  lineHeight: 1.5,
                }}
              >
                {b.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

export default TrustBadges;
