import { Heart, ShoppingBag, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import toast from 'react-hot-toast';
import { FALLBACK_IMAGE, getSafeImageUrl, handleImageError } from '../utils/imageUtils';

const ProductCard = ({ product }) => {
  const { addToCart, isInCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const addRequestInFlight = useRef(false);

  const rawProductId = product?._id ?? product?.ProductId ?? product?.id;
  const productId = rawProductId == null ? '' : String(rawProductId);
  const name      = product.ProductName || product.name || '';
  const price     = product.Price || product.price || 0;
  const discount  = product.Discount || product.discount || 0;
  const category  = product.CategoryName || product.category || product.subcategory_name || '';
  const rating    = product.AverageRating || product.rating || 0;

  // Extract primary image URL
  let primaryImageCandidate = '';
  if (Array.isArray(product.images) && product.images.length > 0) {
    const first = product.images[0];
    primaryImageCandidate = typeof first === 'string' ? first : (first?.ImageUrl || first?.url || first?.image_url || '');
  } else if (typeof product.images === 'string' && product.images.trim()) {
    primaryImageCandidate = product.images.split(',')[0].trim();
  } else if (Array.isArray(product.ProductImages) && product.ProductImages.length > 0) {
    const firstImg = product.ProductImages[0];
    primaryImageCandidate = typeof firstImg === 'string' ? firstImg : (firstImg?.ImageUrl || firstImg?.url || firstImg?.image_url || '');
  }
  if (!primaryImageCandidate) {
    primaryImageCandidate = product.ImageUrl || product.imageUrl || product.image_url || product.image || '';
  }

  const image = getSafeImageUrl(primaryImageCandidate, FALLBACK_IMAGE);
  const inCart     = Boolean(productId) && isInCart(productId);
  const inWishlist = isInWishlist(productId);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inCart || isAddingToCart || addRequestInFlight.current || !productId) return;
    addRequestInFlight.current = true;
    setIsAddingToCart(true);
    try {
      await addToCart({ ...product, ProductId: productId, id: productId });
    } finally {
      addRequestInFlight.current = false;
      setIsAddingToCart(false);
    }
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await toggleWishlist(product);
      if (res !== false && !inWishlist) toast.success('Saved to wishlist', { icon: '❤️', duration: 1500 });
    } catch {
      toast.error('Failed to update wishlist');
    }
  };

  const discountedPrice = discount > 0 ? price * (1 - discount / 100) : null;

  return (
    <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="product-card group h-full flex flex-col"
      >
        {/* Image area */}
        <div className="product-card-image relative">
          <Link to={`/product/${productId}`} aria-label={`View ${name || 'product'}`} className="block w-full h-full">
            <img
              src={image}
              alt={name}
              className="w-full h-full object-cover"
              onError={(e) => handleImageError(e)}
            />

          {/* Discount badge */}
          {discount > 0 && (
            <div
              className="product-card-discount-badge absolute top-2.5 left-2.5 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider"
            >
              −{discount}%
            </div>
          )}

          {/* Hover overlay */}
            <div
              className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-end justify-center pb-4"
            style={{ background: 'linear-gradient(to top, rgba(84,28,44,0.55) 0%, rgba(84,28,44,0.05) 60%, transparent 100%)' }}
          >
            <span
              className="text-white text-[10px] font-medium px-5 py-2 rounded-full uppercase tracking-widest translate-y-2 group-hover:translate-y-0 transition-transform duration-300"
              style={{
                background: 'rgba(84,28,44,0.85)',
                backdropFilter: 'blur(10px)',
                fontFamily: 'var(--font-body)',
                letterSpacing: '0.14em',
                border: '1px solid rgba(255,255,255,0.15)',
              }}
            >
              View Details
            </span>
            </div>
          </Link>

          {/* Wishlist button */}
          <button
            onClick={handleToggleWishlist}
            className="absolute z-10 top-2.5 right-2.5 w-8 h-8 flex items-center justify-center rounded-full transition-all duration-200 hover:scale-110"
            style={{
              background: inWishlist ? 'var(--color-brand-700)' : 'rgba(255,255,255,0.95)',
              color: inWishlist ? 'white' : 'var(--color-brand-500)',
              border: inWishlist ? '1.5px solid var(--color-brand-600)' : '1.5px solid rgba(255,255,255,0.8)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            }}
            aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart className={`w-3.5 h-3.5 ${inWishlist ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex-1 flex flex-col gap-1.5" style={{ background: 'white' }}>
          <Link to={`/product/${productId}`} className="flex-1 flex flex-col gap-1.5 no-underline">
          {category && (
            <p
              className="uppercase"
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '9px',
                letterSpacing: '0.18em',
                color: 'var(--color-gold-600)',
                fontWeight: 500,
              }}
            >
              {category}
            </p>
          )}

          <h3
            className="line-clamp-2 transition-colors duration-200 group-hover:text-brand-700"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: '500',
              fontSize: '1rem',
              lineHeight: 1.3,
              color: 'var(--color-ink)',
              letterSpacing: '0.01em',
            }}
          >
            {name}
          </h3>

          {rating > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className="w-3 h-3"
                  style={{
                    fill: i < Math.round(rating) ? 'var(--color-gold-500)' : 'none',
                    color: i < Math.round(rating) ? 'var(--color-gold-500)' : 'var(--color-neutral-300)',
                  }}
                />
              ))}
              <span
                className="text-[11px] ml-0.5"
                style={{ color: 'var(--color-ink-muted)', fontFamily: 'var(--font-body)' }}
              >
                {parseFloat(rating).toFixed(1)}
              </span>
            </div>
          )}

          <div className="mt-auto pt-2 flex items-baseline gap-2">
            <span
              className="product-card-price-value"
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '1.0625rem',
                fontWeight: '600',
                color: 'var(--color-brand-700)',
              }}
            >
              ₹{parseFloat(discountedPrice || price).toFixed(0)}
            </span>
            {discountedPrice && (
              <span
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: '0.8125rem',
                  color: 'var(--color-ink-muted)',
                  textDecoration: 'line-through',
                }}
              >
                ₹{parseFloat(price).toFixed(0)}
              </span>
            )}
          </div>
          </Link>

          <motion.button
            whileHover={{ scale: inCart ? 1 : 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleAddToCart}
            disabled={isAddingToCart || inCart || !productId}
            aria-busy={isAddingToCart}
            className="w-full mt-2 py-2.5 px-4 font-medium text-[11px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-2 rounded-sm"
            style={
              inCart
                ? {
                    background: 'var(--color-cream-200)',
                    color: 'var(--color-ink-muted)',
                    cursor: 'not-allowed',
                    fontFamily: 'var(--font-body)',
                    letterSpacing: '0.12em',
                    border: '1px solid var(--color-neutral-200)',
                  }
                : {
                    background: 'var(--color-brand-700)',
                    color: 'white',
                    fontFamily: 'var(--font-body)',
                    letterSpacing: '0.12em',
                    border: '1.5px solid var(--color-brand-700)',
                    boxShadow: '0 2px 10px rgba(84,28,44,0.20)',
                  }
            }
            onMouseEnter={(e) => {
              if (!inCart) {
                e.currentTarget.style.background = 'var(--color-gold-500)';
                e.currentTarget.style.color = 'var(--color-brand-900)';
                e.currentTarget.style.borderColor = 'var(--color-gold-500)';
              }
            }}
            onMouseLeave={(e) => {
              if (!inCart) {
                e.currentTarget.style.background = 'var(--color-brand-700)';
                e.currentTarget.style.color = 'white';
                e.currentTarget.style.borderColor = 'var(--color-brand-700)';
              }
            }}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {isAddingToCart ? 'Adding…' : inCart ? 'Added to Bag' : 'Add to Bag'}
          </motion.button>
        </div>
    </motion.div>
  );
};

export const ProductCardSkeleton = () => (
  <div className="product-card bg-white" style={{ border: '1px solid var(--color-neutral-200)' }}>
    <div className="product-card-image skeleton" />
    <div className="p-4 space-y-3">
      <div className="h-2 w-14 skeleton" />
      <div className="space-y-1.5">
        <div className="h-4 w-full skeleton" />
        <div className="h-4 w-3/4 skeleton" />
      </div>
      <div className="h-3 w-20 skeleton" />
      <div className="h-5 w-1/3 skeleton" />
      <div className="h-9 w-full skeleton" />
    </div>
  </div>
);

export default ProductCard;
