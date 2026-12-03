import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, Heart, UserRound, Menu, X, LogOut, ChevronDown,
  ShoppingBag, Sparkles, ArrowRight,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import BrandLogo from './BrandLogo';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useAuthContext } from '../../context/AuthContext';

const collectionLinks = [
  { title: 'Necklaces', to: '/products?category=Necklaces', note: 'Signature layers' },
  { title: 'Earrings', to: '/products?category=Earrings', note: 'Light-catching details' },
  { title: 'Bangles', to: '/products?category=Bangles', note: 'Made to be stacked' },
  { title: 'Rings', to: '/products?category=Rings', note: 'Everyday heirlooms' },
];

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isShopMenuOpen, setIsShopMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const userMenuRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { wishlistItems = [] } = useWishlist();
  const { getCartCount } = useCart();
  const { user, logoutUser } = useAuthContext();
  const cartCount = getCartCount();

  // Keep search bar in sync with the URL ?search= param
  useEffect(() => {
    const urlSearch = searchParams.get('search') || '';
    setSearchQuery(urlSearch);
  }, [searchParams]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false);
      }
      if (![desktopSearchRef.current, mobileSearchRef.current].some((node) => node?.contains(event.target))) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logoutUser();
    setIsUserMenuOpen(false);
    navigate('/login');
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;
    navigate(`/products?search=${encodeURIComponent(query)}`);
    setSearchFocused(false);
    setMobileSearchOpen(false);
    setIsMenuOpen(false);
  };

  const selectCollection = (to) => {
    navigate(to);
    setIsShopMenuOpen(false);
    setIsMenuOpen(false);
    setMobileSearchOpen(false);
  };

  const suggestions = searchQuery.trim()
    ? collectionLinks.filter(({ title, note }) => `${title} ${note}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : collectionLinks.slice(0, 3);

  const renderSearchBox = (id, mobile = false) => (
    <form className={`site-search${mobile ? ' site-search--mobile' : ''}`} onSubmit={handleSearch} role="search">
      <label className="sr-only" htmlFor={id}>Search jewellery</label>
      <Search className="site-search__icon" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        onFocus={() => setSearchFocused(true)}
        placeholder="Search a little something…"
        autoComplete="off"
        aria-controls={`${id}-suggestions`}
        aria-expanded={searchFocused}
        aria-autocomplete="list"
      />
      <button type="submit" aria-label="Submit search"><ArrowRight aria-hidden="true" /></button>
      <AnimatePresence>
        {searchFocused && suggestions.length > 0 && (
          <motion.div
            id={`${id}-suggestions`}
            className="site-search__suggestions"
            role="listbox"
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.16 }}
          >
            <span className="site-search__suggestion-label">Explore collections</span>
            {suggestions.map(({ title, to }) => (
              <button
                key={title}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectCollection(to)}
              >
                <span>{title}</span><ArrowRight aria-hidden="true" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );

  return (
    <motion.header
      className={`site-header${isScrolled ? ' site-header--scrolled' : ''}`}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      <div className="site-header__main">
        <div className="site-header__utility">
          <button
            className="icon-button site-header__mobile-menu"
            type="button"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X /> : <Menu />}
          </button>
          <div className="site-header__mobile-search-toggle">
            <button
              className="icon-button"
              type="button"
              aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
              aria-expanded={mobileSearchOpen}
              onClick={() => setMobileSearchOpen((open) => !open)}
            >
              {mobileSearchOpen ? <X /> : <Search />}
            </button>
          </div>
        </div>

        <BrandLogo />

        <div className="site-header__search" ref={desktopSearchRef}>
          {renderSearchBox('desktop-jewellery-search')}
        </div>

        <div className="site-header__actions">
          <div className="site-header__account" ref={userMenuRef}>
            <button
              className="icon-button"
              type="button"
              aria-label={user ? 'Open account menu' : 'Sign in'}
              aria-expanded={isUserMenuOpen}
              onClick={() => setIsUserMenuOpen((open) => !open)}
            >
              <UserRound aria-hidden="true" />
              <span className="site-header__action-label">{user ? user.name?.split(' ')[0] || 'Account' : 'Account'}</span>
              <ChevronDown className="site-header__chevron" aria-hidden="true" />
            </button>
            <AnimatePresence>
              {isUserMenuOpen && (
                <motion.div
                  className="account-menu"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 5, scale: 0.99 }}
                  transition={{ duration: 0.16 }}
                >
                  {user ? (
                    <>
                      <div className="account-menu__intro">
                        <span className="account-menu__eyebrow">Your SHINGARVI</span>
                        <strong>{user.name || 'Welcome back'}</strong>
                        {user.email && <small>{user.email}</small>}
                      </div>
                      <Link to="/profile" onClick={() => setIsUserMenuOpen(false)}>My profile</Link>
                      <Link to="/orders" onClick={() => setIsUserMenuOpen(false)}>Order history</Link>
                      <Link to="/change-password" onClick={() => setIsUserMenuOpen(false)}>Password & security</Link>
                      <button type="button" className="account-menu__logout" onClick={handleLogout}><LogOut /> Sign out</button>
                    </>
                  ) : (
                    <>
                      <div className="account-menu__intro">
                        <span className="account-menu__eyebrow">A little more personal</span>
                        <strong>Your jewellery story starts here.</strong>
                      </div>
                      <Link to="/login" onClick={() => setIsUserMenuOpen(false)}>Sign in <ArrowRight /></Link>
                      <Link to="/register" onClick={() => setIsUserMenuOpen(false)}>Create an account <ArrowRight /></Link>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Link className="icon-button site-header__wishlist" to="/wishlist" aria-label={`Wishlist${wishlistItems.length ? `, ${wishlistItems.length} items` : ''}`}>
            <Heart aria-hidden="true" />
            <span className="site-header__action-label">Saved</span>
            {wishlistItems.length > 0 && <span className="count-dot">{wishlistItems.length > 99 ? '99+' : wishlistItems.length}</span>}
          </Link>

          <Link className="icon-button site-header__bag" to="/cart" aria-label={`Shopping bag${cartCount ? `, ${cartCount} items` : ''}`}>
            <ShoppingBag aria-hidden="true" />
            <span className="site-header__action-label">Bag</span>
            {cartCount > 0 && <span className="count-dot">{cartCount > 99 ? '99+' : cartCount}</span>}
          </Link>
        </div>
      </div>

      <div className="site-header__search-mobile" ref={mobileSearchRef}>
        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              {renderSearchBox('mobile-jewellery-search', true)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav className="site-nav" aria-label="Main navigation">
        <div className="site-nav__inner">
          <div className="site-nav__shop-wrap" onMouseLeave={() => setIsShopMenuOpen(false)}>
            <button
              type="button"
              className="site-nav__link"
              aria-expanded={isShopMenuOpen}
              onClick={() => setIsShopMenuOpen((open) => !open)}
              onMouseEnter={() => setIsShopMenuOpen(true)}
            >
              Shop <ChevronDown aria-hidden="true" />
            </button>
            <AnimatePresence>
              {isShopMenuOpen && (
                <motion.div
                  className="site-mega-menu"
                  initial={{ opacity: 0, y: 9 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  transition={{ duration: 0.16 }}
                >
                  <div className="site-mega-menu__heading">
                    <span className="brand-kicker">Find your forever piece</span>
                    <strong>Shop the collections</strong>
                  </div>
                  <div className="site-mega-menu__links">
                    {collectionLinks.map(({ title, to, note }) => (
                      <Link key={title} to={to} onClick={() => setIsShopMenuOpen(false)}>
                        <span><strong>{title}</strong><small>{note}</small></span><ArrowRight aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                  <Link className="site-mega-menu__all" to="/products" onClick={() => setIsShopMenuOpen(false)}>
                    View all jewellery <ArrowRight aria-hidden="true" />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <Link className="site-nav__link" to="/products?filter=new">New arrivals</Link>
          <Link className="site-nav__link" to="/products?category=Bridal">The bridal edit</Link>
          <a className="site-nav__link" href="/#our-story">Our story</a>
          <span className="site-nav__note"><Sparkles aria-hidden="true" /> Thoughtfully chosen. Beautifully worn.</span>
        </div>
      </nav>

      <AnimatePresence>
        {isMenuOpen && (
          <>
            <motion.button
              className="mobile-menu-backdrop"
              aria-label="Close navigation menu"
              onClick={() => setIsMenuOpen(false)}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            />
            <motion.nav
              className="mobile-menu-panel"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <div className="mobile-menu-panel__top"><BrandLogo compact /><button className="icon-button" type="button" aria-label="Close menu" onClick={() => setIsMenuOpen(false)}><X /></button></div>
              <p className="brand-kicker">Explore SHINGARVI</p>
              <Link to="/products" onClick={() => setIsMenuOpen(false)}>All jewellery <ArrowRight /></Link>
              {collectionLinks.map(({ title, to }) => <Link key={title} to={to} onClick={() => setIsMenuOpen(false)}>{title}<ArrowRight /></Link>)}
              <Link to="/products?filter=new" onClick={() => setIsMenuOpen(false)}>New arrivals <ArrowRight /></Link>
              <Link to="/products?category=Bridal" onClick={() => setIsMenuOpen(false)}>The bridal edit <ArrowRight /></Link>
              <div className="mobile-menu-panel__footer"><Link to="/profile" onClick={() => setIsMenuOpen(false)}>My account</Link><Link to="/wishlist" onClick={() => setIsMenuOpen(false)}>Saved pieces ({wishlistItems.length})</Link></div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </motion.header>
  );
};

export default Header;
