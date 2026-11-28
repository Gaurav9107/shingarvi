import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Star } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { couponService, bannerService } from '../api/backendServices';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import TrustBadges from '../components/TrustBadges';
import { useBestSellers } from '../hooks/useProducts';
import { useCategories } from '../hooks/useCategories';
import { getTestimonials } from '../services/testimonialService';
import { PageTransition, FadeInWhenVisible } from '../components/ui/PageTransition';
import { getSafeImageUrl, handleImageError } from '../utils/imageUtils';

const EDITORIAL = '/images/editorial';
const FALLBACK_HERO = `${EDITORIAL}/bridal-hero.webp`;

const getCategoryImage = (name = '') => {
  const normalized = name.toLowerCase();
  if (normalized.includes('earring') || normalized.includes('stud')) return `${EDITORIAL}/gold-earrings.webp`;
  if (normalized.includes('ring') || normalized.includes('bangle') || normalized.includes('bracelet')) return `${EDITORIAL}/jewellery-flatlay.webp`;
  return `${EDITORIAL}/ivory-jewellery.webp`;
};

const Home = () => {
  const { products: bestSellers, loading: bestsellersLoading, error: bestsellersError } = useBestSellers(6);
  const { categories, loading: categoriesLoading, error: categoriesError } = useCategories();
  const [testimonials, setTestimonials] = useState([]);
  const [testimonialsLoading, setTestimonialsLoading] = useState(true);
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const [heroBanners, setHeroBanners] = useState([]);
  const [storyImage, setStoryImage] = useState(`${EDITORIAL}/ivory-jewellery.webp`);
  const [currentBanner, setCurrentBanner] = useState(0);
  const [bannerDirection, setBannerDirection] = useState(1);
  const [bannersLoading, setBannersLoading] = useState(true);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await bannerService.getActive('hero');
        if (mounted) setHeroBanners(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to load hero banners', error);
      } finally {
        if (mounted) setBannersLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    bannerService.getActive('story')
      .then((banners) => {
        if (mounted && banners.length > 0) {
          setStoryImage(getSafeImageUrl(banners[0].image_url, `${EDITORIAL}/ivory-jewellery.webp`));
        }
      })
      .catch((error) => console.error('Failed to load story image banner', error));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || heroBanners.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setBannerDirection(1);
      setCurrentBanner((previous) => (previous + 1) % heroBanners.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [heroBanners.length, prefersReducedMotion]);

  useEffect(() => {
    let mounted = true;
    const loadTestimonials = async () => {
      try {
        const data = await getTestimonials();
        if (mounted) setTestimonials(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to load testimonials', error);
        if (mounted) setTestimonials([]);
      } finally {
        if (mounted) setTestimonialsLoading(false);
      }
    };
    loadTestimonials();
    return () => { mounted = false; };
  }, []);

  const nextTestimonial = () => {
    if (testimonials.length > 0) setCurrentTestimonial((previous) => (previous + 1) % testimonials.length);
  };
  const prevTestimonial = () => {
    if (testimonials.length > 0) setCurrentTestimonial((previous) => (previous - 1 + testimonials.length) % testimonials.length);
  };

  const activeBanner = heroBanners[currentBanner];
  const heroImage = bannersLoading
    ? null
    : activeBanner
      ? getSafeImageUrl(activeBanner.image_url, FALLBACK_HERO)
      : FALLBACK_HERO;

  return (
    <PageTransition variant="slideUp">
      <div className="min-h-screen" style={{ background: 'var(--color-cream-100)' }}>
        <motion.section
          className="editorial-hero"
          aria-label="SHINGARVI fine jewellery collection"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.55 }}
        >
          <motion.div
            className="editorial-hero__copy"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
          >
            <p className="editorial-hero__overline">Fine jewellery, made personal</p>
            <h1>A little heirloom, <em>for every day.</em></h1>
            <p className="editorial-hero__lead">
              “Thoughtful details, timeless elegance, and jewellery that feels uniquely yours.”
            </p>
            <div className="editorial-hero__actions">
              <Link to="/products" className="btn-primary inline-flex items-center gap-3">
                Discover the collection <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link to="/products?category=Bridal" className="editorial-hero__secondary">
                The bridal edit <ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <div className="editorial-hero__note"><Sparkles aria-hidden="true" /> Thoughtfully chosen. Beautifully worn.</div>
          </motion.div>

          <div className="editorial-hero__visual">
            {bannersLoading ? (
              <div className="w-full h-full skeleton" aria-label="Loading collection imagery" />
            ) : (
              <AnimatePresence mode="sync">
                <motion.img
                  key={heroImage}
                  src={heroImage}
                  alt={activeBanner?.title || 'Indian bridal jewellery by SHINGARVI'}
                  initial={{ opacity: 0.75, x: prefersReducedMotion ? 0 : `${bannerDirection * 100}%` }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0.75, x: prefersReducedMotion ? 0 : `${bannerDirection * -100}%` }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.8, ease: [0.77, 0, 0.175, 1] }}
                  onError={(event) => {
                    if (event.currentTarget.src !== new URL(FALLBACK_HERO, window.location.origin).href) event.currentTarget.src = FALLBACK_HERO;
                    else handleImageError(event);
                  }}
                />
              </AnimatePresence>
            )}
            {!bannersLoading && heroBanners.length > 1 && (
              <div className="editorial-hero__controls" aria-label="Featured collections">
                <div className="editorial-hero__dots">
                  {heroBanners.map((banner, index) => (
                    <button
                      type="button"
                      key={banner.BannerId || banner.id || index}
                      aria-label={`Show collection ${index + 1}`}
                      aria-current={index === currentBanner ? 'true' : undefined}
                      onClick={() => {
                        setBannerDirection(index >= currentBanner ? 1 : -1);
                        setCurrentBanner(index);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

        </motion.section>

        <div className="editorial-intro">
          <p>Beautifully Crafted, Forever Cherished. <span aria-hidden="true">·</span> 7-day easy returns</p>
        </div>

        <FadeInWhenVisible>
          <section className="section-light py-16 md:py-20">
            <div className="container mx-auto px-4 lg:px-8">
              <header className="editorial-heading text-center">
                <span className="brand-kicker">A piece for every chapter</span>
                <h2>Find your forever piece</h2>
                <p>Considered details, made to be worn and loved.</p>
              </header>

              {categoriesLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-5" aria-label="Loading categories">
                  {[...Array(4)].map((_, index) => <div key={index} className="aspect-[0.83] skeleton" />)}
                </div>
              ) : categoriesError ? (
                <p className="text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>Unable to load categories.</p>
              ) : categories.length > 0 ? (
                <div className="editorial-categories grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                  {categories.map((category) => {
                    const categoryId = category.CategoryId || category.id;
                    const categoryName = category.CategoryName || category.name || '';
                    const fallback = getCategoryImage(categoryName);
                    const image = getSafeImageUrl(category.ImageUrl || category.image || category.image_url, fallback);
                    return (
                      <Link
                        key={categoryId}
                        to={`/products?category=${encodeURIComponent(categoryName)}`}
                        aria-label={`Shop ${categoryName}`}
                        className="group"
                      >
                        <div className="relative aspect-[0.83] overflow-hidden bg-cream-200">
                          <img
                            src={image}
                            alt={categoryName}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            onError={(event) => {
                              if (event.currentTarget.src !== new URL(fallback, window.location.origin).href) event.currentTarget.src = fallback;
                              else handleImageError(event);
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#241614]/70 via-transparent to-transparent" />
                          <span className="category-card__name">{categoryName}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>New collections are being prepared. Please check back shortly.</p>
              )}
            </div>
          </section>
        </FadeInWhenVisible>

        <FadeInWhenVisible>
          <section className="py-16 md:py-20" style={{ background: 'var(--color-cream-200)' }}>
            <div className="container mx-auto px-4 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end md:justify-between mb-9 md:mb-12 gap-4">
                <div className="editorial-heading !mb-0">
                  <span className="brand-kicker">Most loved</span>
                  <h2>Bestsellers</h2>
                  <p>Pieces our community keeps close.</p>
                </div>
                <Link to="/products" className="editorial-hero__secondary self-start md:self-end">
                  View all jewellery <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              {bestsellersLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3 md:gap-6">
                  {[...Array(6)].map((_, index) => <ProductCardSkeleton key={index} />)}
                </div>
              ) : bestsellersError ? (
                <p className="text-center text-sm py-12" style={{ color: 'var(--color-ink-muted)' }}>Unable to load products.</p>
              ) : bestSellers.length > 0 ? (
                <motion.div
                  className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3 md:gap-6"
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: '-50px' }}
                  variants={{ visible: { transition: { staggerChildren: 0.07 } } }}
                >
                  {bestSellers.map((product) => (
                    <motion.div
                      key={product.ProductId || product.id}
                      variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
                      transition={{ duration: 0.32 }}
                    >
                      <ProductCard product={product} />
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <p className="text-center text-sm py-12" style={{ color: 'var(--color-ink-muted)' }}>No products available at the moment.</p>
              )}
            </div>
          </section>
        </FadeInWhenVisible>

        <FadeInWhenVisible>
          <section className="story-panel" id="our-story">
            <div className="story-panel__image">
              <img src={storyImage} alt="Hand-finished jewellery arranged on soft ivory fabric" loading="lazy" />
            </div>
            <div className="story-panel__copy">
              <span className="brand-kicker">A little about us</span>
              <h2>Adornment with a story to tell.</h2>
              <p>Inspired by timeless beauty and artistic craftsmanship, SHINGARVI brings a softer sensibility to jewellery: expressive enough for an occasion, elegant enough to wear every day</p>
              <Link to="/products">Discover the collection <ArrowRight aria-hidden="true" /></Link>
            </div>
          </section>
        </FadeInWhenVisible>

        <FadeInWhenVisible><TrustBadges /></FadeInWhenVisible>

        <FadeInWhenVisible>
          <section className="section-light py-16 md:py-20">
            <div className="container mx-auto px-4 lg:px-8">
              <header className="editorial-heading text-center">
                <span className="brand-kicker">Stories from you</span>
                <h2>Worn with love</h2>
                <p>A few kind words from our community.</p>
              </header>
              {testimonialsLoading ? (
                <div className="max-w-2xl mx-auto h-40 skeleton" />
              ) : testimonials.length > 0 ? (
                <div className="max-w-2xl mx-auto relative px-4 md:px-0">
                  <div className="testimonial-card p-8 md:p-14 text-center">
                    <div
                      className="flex justify-center gap-1 mb-6"
                      aria-label={`Rated ${testimonials[currentTestimonial]?.rating || 5} out of five`}
                    >
                      {[...Array(5)].map((_, index) => (
                        <Star
                          key={index}
                          className="w-4 h-4"
                          fill={index < (testimonials[currentTestimonial]?.rating || 5) ? 'currentColor' : 'none'}
                          style={{ color: 'var(--color-gold-500)' }}
                        />
                      ))}
                    </div>
                    <p className="testimonial-card__quote">“{testimonials[currentTestimonial]?.quote}”</p>
                    <p className="testimonial-card__author">— {testimonials[currentTestimonial]?.name}</p>
                  </div>
                  {testimonials.length > 1 && (
                    <>
                      <button type="button" onClick={prevTestimonial} className="testimonial-arrow testimonial-arrow--previous" aria-label="Previous testimonial"><ChevronLeft /></button>
                      <button type="button" onClick={nextTestimonial} className="testimonial-arrow testimonial-arrow--next" aria-label="Next testimonial"><ChevronRight /></button>
                      <div className="flex justify-center gap-2 mt-5">
                        {testimonials.map((item, index) => (
                          <button
                            type="button"
                            key={item.id || index}
                            onClick={() => setCurrentTestimonial(index)}
                            className={`testimonial-dot${index === currentTestimonial ? ' testimonial-dot--active' : ''}`}
                            aria-label={`Show testimonial ${index + 1}`}
                            aria-current={index === currentTestimonial ? 'true' : undefined}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>No reviews yet. Be the first to share your experience.</p>
              )}
            </div>
          </section>
        </FadeInWhenVisible>

        <motion.section
          className="offer-panel py-14 md:py-16 text-center"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
          viewport={{ once: true, margin: '-80px' }}
        >
          <div className="container mx-auto px-4 lg:px-8">
            <span className="brand-kicker">A small thank you</span>
            <h2>Something lovely is waiting.</h2>
            <DynamicCouponBanner />
            <div className="mt-8"><Link to="/products" className="btn-gold">Shop the collection</Link></div>
          </div>
        </motion.section>
      </div>
    </PageTransition>
  );
};

export default Home;

function DynamicCouponBanner() {
  const [coupon, setCoupon] = useState(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await couponService.getActive();
        if (mounted && Array.isArray(list) && list.length > 0) setCoupon(list[0]);
      } catch (error) {
        console.error('Failed to load coupons', error);
      }
    })();
    return () => { mounted = false; };
  }, []);

  if (!coupon) {
    return <p className="offer-panel__copy">Discover new arrivals and occasion pieces, chosen with care.</p>;
  }

  return (
    <p className="offer-panel__copy">
      Use code <span className="offer-panel__code">{coupon.code}</span> at checkout
    </p>
  );
}
