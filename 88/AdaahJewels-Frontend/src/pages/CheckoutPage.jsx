import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Lock, Check, CreditCard, Search, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cartService, couponService, shadowfaxService } from '../api/backendServices';
import RazorpayCheckout from '../components/RazorpayCheckout';
import { useAuthContext } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import toast from 'react-hot-toast';
import STATES_AND_CITIES from '../data/statesAndCities.json';

const PAYMENT_OPTIONS = [
  { id: 'online', label: 'Pay Online', sub: 'Card / UPI / Net Banking via Razorpay', icon: CreditCard },
  // Cash on Delivery temporarily disabled
  // { id: 'cod', label: 'Cash on Delivery', sub: 'Pay ₹49 extra. Available on orders up to ₹5000', icon: Banknote },
];

// COD temporarily disabled — don't set hardcoded COD fees here
// const COD_FEE = 49;   // ₹ extra for COD
// const COD_MAX = 5000; // max order value for COD

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { clearCart, deliveryMethod } = useCart();

  const [currentStep, setCurrentStep] = useState(1);
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shadowfaxQuote, setShadowfaxQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [paymentError, setPaymentError] = useState('');

  // Shipping
  const [shippingData, setShippingData] = useState({
    fullName: user?.Name || user?.name || '',
    phoneNumber: user?.MobileNumber || user?.phone || '',
    email: user?.Email || user?.email || '',
    address: '', city: '', state: '', zipCode: '',
  });
  const [shippingErrors, setShippingErrors] = useState({});

  // Coupon
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponDropdownOpen, setCouponDropdownOpen] = useState(false);
  const couponDropdownRef = useRef(null);
  const couponDropdownTriggerRef = useRef(null);

  // Payment (COD removed) — we only use online payments

  async function loadCart() {
    try {
      setLoading(true);
      const items = await cartService.get();
      if (!items || items.length === 0) {
        toast.error('Your cart is empty');
        navigate('/cart');
        return;
      }
      setCartItems(items.map(i => {
        const numericPrice = Number(i.price ?? i.Price ?? 0);
        const numericQty = Number(i.quantity ?? i.Quantity ?? 1);
        return {
          ...i,
          ProductId: i.productId || i.ProductId,
          ProductName: i.name || i.ProductName || '',
          ProductImage: i.image || i.ImageUrl || '',
          Price: numericPrice,
          price: numericPrice,
          Quantity: numericQty,
          quantity: numericQty,
        };
      }));
    } catch {
      toast.error('Failed to load cart');
      navigate('/cart');
    } finally {
      setLoading(false);
    }
  }

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    const timer = setTimeout(() => {
      loadCart();
    }, 0);
    return () => clearTimeout(timer);
  }, [user, navigate]); // eslint-disable-line

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    couponService.getAvailable()
      .then(coupons => {
        if (!Array.isArray(coupons)) throw new Error('Invalid available coupons response');
        if (active) setAvailableCoupons(coupons);
      })
      .catch(error => {
        console.error('Failed to load available coupons', error);
        if (active) toast.error('Failed to load available coupons');
      });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!couponDropdownOpen) return undefined;
    const closeOnOutsideClick = event => {
      if (!couponDropdownRef.current?.contains(event.target)) {
        setCouponDropdownOpen(false);
      }
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setCouponDropdownOpen(false);
        couponDropdownTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [couponDropdownOpen]);

  // ── Calculations ────────────────────────────────────────────────────────────
  const subtotal = cartItems.reduce((s, i) => s + i.Price * i.Quantity, 0);
  const shippingCost = shadowfaxQuote?.total ?? 0;
  // COD is disabled — force online payments only
  const effectivePaymentMethod = 'online';
  const codFee = 0;
  // GST commented out
  // const gst          = Math.round((subtotal + shippingCost) * 0.18 * 100) / 100;
  // const gst          = 0;
  const total = Math.max(0, subtotal + shippingCost + codFee - couponDiscount);

  // ── Validation ──────────────────────────────────────────────────────────────
  const validateShipping = () => {
    const errors = {};
    if (!shippingData.fullName.trim()) errors.fullName = 'Full name required';
    if (!shippingData.phoneNumber.trim()) errors.phoneNumber = 'Phone required';
    if (!shippingData.address.trim()) errors.address = 'Address required';
    if (!shippingData.city.trim()) errors.city = 'City required';
    if (!shippingData.state.trim()) errors.state = 'State required';
    if (!/^\d{6}$/.test(shippingData.zipCode.trim())) errors.zipCode = 'Enter a valid 6-digit pincode';
    setShippingErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleShippingChange = e => {
    const { name, value } = e.target;
    setShippingData(prev => ({ ...prev, [name]: value }));
    if (name === 'zipCode') {
      setShadowfaxQuote(null);
      setQuoteError('');
    }
    if (shippingErrors[name]) setShippingErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleShippingSelection = (name, value) => {
    setShippingData(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'state' ? { city: '' } : {}),
    }));
    setShippingErrors(prev => ({
      ...prev,
      [name]: '',
      ...(name === 'state' ? { city: '' } : {}),
    }));
  };

  // ── Coupon ──────────────────────────────────────────────────────────────────
  const handleApplyCoupon = async (code = couponCode) => {
    const codeToApply = code.trim();
    if (!codeToApply) { toast.error('Enter a coupon code'); return; }
    try {
      const result = await couponService.validate(codeToApply, subtotal);
      const discount = Number(result.discountAmount || 0);
      setCouponCode(codeToApply);
      setCouponDiscount(Number(discount || 0));
      setCouponApplied(true);
      toast.success(`Coupon applied! You save ₹${Number(discount || 0).toFixed(0)}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid coupon code');
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode(''); setCouponDiscount(0); setCouponApplied(false);
  };

  // ── Continue step 1 with validation ─────────────────────────────────────────
  const handleContinueShipping = async () => {
    const destinationPincode = shippingData.zipCode.trim();
    if (!/^\d{6}$/.test(destinationPincode)) {
      setShippingErrors(prev => ({ ...prev, zipCode: 'Enter a valid 6-digit pincode' }));
      return;
    }

    if (shadowfaxQuote?.destinationPincode === destinationPincode) {
      if (validateShipping()) setCurrentStep(2);
      else toast.error('Shadowfax delivery is available. Complete the required address fields to continue.');
      return;
    }

    setQuoteLoading(true);
    setShadowfaxQuote(null);
    setQuoteError('');
    try {
      const quote = await shadowfaxService.getForwardRate(destinationPincode);
      setShadowfaxQuote({ ...quote, destinationPincode });
      if (validateShipping()) setCurrentStep(2);
      else toast.success('Shadowfax delivery is available. Complete the address fields to continue.');
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || 'Shadowfax delivery is unavailable for this pincode';
      setQuoteError(message);
      toast.error(message);
    } finally {
      setQuoteLoading(false);
    }
  };

  // ── Place Order ─────────────────────────────────────────────────────────────
  const handleBeforePayment = () => {
    setPaymentError('');
    if (!validateShipping()) { setCurrentStep(1); return false; }
    if (!shadowfaxQuote) {
      setCurrentStep(1);
      toast.error('Check Shadowfax delivery for this pincode first');
      return false;
    }
    if (shadowfaxQuote.destinationPincode !== shippingData.zipCode.trim()) {
      setShadowfaxQuote(null);
      setCurrentStep(1);
      toast.error('Recheck Shadowfax delivery for the updated pincode');
      return false;
    }
    return true;
  };

  const handlePaymentFailure = message => {
    setPaymentError(message || 'Razorpay could not open. Please try again.');
  };

  const handlePaymentSuccess = async payment => {
    await clearCart().catch(() => { });
    setCartItems([]);
    toast.success('Payment successful! Order confirmed.');
    navigate(`/order-confirmation/${payment.orderId}`);
  };

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen"
        style={{ background: 'var(--color-cream-100)' }}>
        <div className="animate-spin rounded-full h-12 w-12 border-4"
          style={{ borderColor: 'var(--color-brand-100)', borderTopColor: 'var(--color-brand-500)' }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 md:py-12" style={{ background: 'var(--color-cream-100)' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Heading with Mobile Logo */}
        <div className="mb-8">
          {/* Mobile Header with Logo */}
          <div className="md:hidden mb-6 text-center">
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden"
                style={{ background: '#FFF9F0', border: '1px solid #D6AE65' }}>
                <img src="/images/brand/shingarvi-mark.png" alt="" width="260" height="260" className="w-full h-full object-cover" />
              </div>
              <h1 className="font-display font-black text-2xl" style={{ color: 'var(--color-ink)' }}>
                SHINGARVI
              </h1>
            </div>
            <p className="text-xs italic" style={{ color: 'var(--color-ink-muted)' }}>
              Timeless Elegance, Modern Grace
            </p>
          </div>

          <h1 className="font-display font-black text-3xl md:text-4xl mb-1"
            style={{ color: 'var(--color-ink)' }}>Checkout</h1>
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Complete your purchase securely
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-0 mb-10 max-w-sm">
          {[
            { n: 1, label: 'Shipping' },
            { n: 2, label: 'Delivery' },
            { n: 3, label: 'Payment' },
          ].map(({ n, label }, idx) => (
            <div key={n} className="flex items-center flex-1 last:flex-none">
              <button
                onClick={() => n < currentStep && setCurrentStep(n)}
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-all ${n < currentStep ? 'cursor-pointer' : 'cursor-default'
                  }`}
                style={{
                  background: currentStep >= n ? 'var(--color-brand-600)' : 'var(--color-neutral-200)',
                  color: currentStep >= n ? 'white' : 'var(--color-ink-muted)',
                }}
              >
                {n < currentStep ? <Check className="w-4 h-4" /> : n}
              </button>
              <span className="ml-2 text-xs font-semibold hidden sm:block shrink-0"
                style={{ color: currentStep >= n ? 'var(--color-ink)' : 'var(--color-ink-muted)' }}>
                {label}
              </span>
              {idx < 2 && (
                <div className="flex-1 h-0.5 mx-2"
                  style={{ background: currentStep > n ? 'var(--color-brand-400)' : 'var(--color-neutral-200)' }} />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* ── Left: Steps ── */}
          <div className="lg:col-span-2 space-y-5">

            {/* Step 1: Shipping */}
            <StepCard title="Shipping Address" step={1} current={currentStep}
              onEdit={() => setCurrentStep(1)}>
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Full Name" required error={shippingErrors.fullName}>
                    <input name="fullName" value={shippingData.fullName}
                      onChange={handleShippingChange} placeholder="Priya Sharma"
                      className="input-premium w-full" />
                  </Field>
                  <Field label="Phone Number" required error={shippingErrors.phoneNumber}>
                    <input name="phoneNumber" value={shippingData.phoneNumber}
                      onChange={handleShippingChange} placeholder="9876543210" type="tel"
                      className="input-premium w-full" />
                  </Field>
                </div>
                <Field label="Email">
                  <input name="email" value={shippingData.email} readOnly type="email"
                    className="input-premium w-full opacity-70 cursor-not-allowed" />
                </Field>
                <Field label="Street Address" required error={shippingErrors.address}>
                  <input name="address" value={shippingData.address}
                    onChange={handleShippingChange} placeholder="123, Main Street, Apartment 4B"
                    className="input-premium w-full" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="State" required error={shippingErrors.state}>
                    <AddressDropdown
                      id="shipping-state"
                      label="State"
                      value={shippingData.state}
                      options={Object.keys(STATES_AND_CITIES).sort()}
                      placeholder="Select State"
                      onChange={value => handleShippingSelection('state', value)}
                    />
                  </Field>
                  <Field label="City" required error={shippingErrors.city}>
                    <AddressDropdown
                      id="shipping-city"
                      label="City"
                      value={shippingData.city}
                      options={shippingData.state ? STATES_AND_CITIES[shippingData.state] || [] : []}
                      placeholder="Select City"
                      disabled={!shippingData.state}
                      onChange={value => handleShippingSelection('city', value)}
                    />
                  </Field>
                </div>
                <Field label="Pincode" required error={shippingErrors.zipCode}>
                  <input name="zipCode" value={shippingData.zipCode}
                    onChange={handleShippingChange} placeholder="400001"
                    className="input-premium w-full" />
                </Field>
                <button onClick={handleContinueShipping} disabled={quoteLoading}
                  className="btn-primary w-full justify-center mt-2">
                  {quoteLoading ? 'Checking Shadowfax…' : shadowfaxQuote?.destinationPincode === shippingData.zipCode.trim() ? 'Continue to Delivery →' : 'Check Delivery & Continue →'}
                </button>
                {quoteError && <p role="alert" className="text-sm text-red-600 mt-2">{quoteError}</p>}
              </div>
            </StepCard>

            {/* Step 2: Shipping Method */}
            {currentStep >= 2 && (
              <StepCard title="Delivery Method" step={2} current={currentStep}
                onEdit={() => setCurrentStep(2)}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 rounded-xl border-2 border-brand-500 bg-brand-50">
                    <div>
                      <p className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>Shadowfax Delivery</p>
                      <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>Prepaid shipping quote for {shippingData.zipCode}</p>
                    </div>
                    <span className="font-bold text-sm" style={{ color: 'var(--color-ink)' }}>₹{shadowfaxQuote.total.toFixed(2)}</span>
                  </div>
                  <button onClick={() => setCurrentStep(3)}
                    className="btn-primary w-full justify-center mt-2">
                    Continue to Payment →
                  </button>
                </div>
              </StepCard>
            )}

            {/* Step 3: Payment Method */}
            {currentStep >= 3 && (
              <StepCard title="Payment Method" step={3} current={currentStep}>
                <div className="space-y-3 mb-5">
                  {PAYMENT_OPTIONS.map(opt => {
                    const Icon = opt.icon;
                    const disabled = false; // COD removed, no option is disabled
                    const selected = effectivePaymentMethod === opt.id;
                    return (
                      <label key={opt.id}
                        className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all ${disabled
                            ? 'opacity-40 cursor-not-allowed border-neutral-100'
                            : selected
                              ? 'border-brand-500 bg-brand-50 cursor-pointer'
                              : 'border-neutral-200 hover:border-brand-300 cursor-pointer'
                          }`}>
                        <RadioDot checked={selected && !disabled} />
                        <input type="radio" name="payment" value={opt.id}
                          checked={selected}
                          disabled={disabled}
                          onChange={() => { }}
                          className="sr-only" />
                        <Icon className="w-5 h-5 shrink-0 mt-0.5"
                          style={{ color: 'var(--color-brand-500)' }} />
                        <div className="flex-1">
                          <p className="font-semibold text-sm" style={{ color: 'var(--color-ink)' }}>
                            {opt.label}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                            {opt.sub}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* COD info removed — only online payments allowed */}

                <div className="p-3 rounded-xl flex items-center gap-2 mb-5 text-sm"
                  style={{ background: 'var(--color-brand-50)', border: '1px solid var(--color-brand-100)' }}>
                  <Lock className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--color-brand-500)' }} />
                  <span style={{ color: 'var(--color-ink-secondary)' }}>
                    Your payment is 256-bit SSL encrypted and secure.
                  </span>
                </div>

                <RazorpayCheckout
                  orderId="pending"
                  amount={total}
                  deliveryMethod={deliveryMethod}
                  shippingAddress={{
                    name: shippingData.fullName,
                    phone: shippingData.phoneNumber,
                    address: shippingData.address,
                    city: shippingData.city,
                    state: shippingData.state,
                    pincode: shadowfaxQuote?.destinationPincode || shippingData.zipCode.trim(),
                  }}
                  couponCode={couponApplied ? couponCode.trim() : ''}
                  customerName={shippingData.fullName}
                  customerEmail={user?.email || user?.Email || ''}
                  customerPhone={shippingData.phoneNumber}
                  onBeforePayment={handleBeforePayment}
                  onSuccess={handlePaymentSuccess}
                  onFailure={handlePaymentFailure}
                  className="btn-primary w-full justify-center text-base py-4"
                >
                  Pay ₹{total.toFixed(2)} Securely
                </RazorpayCheckout>
                {paymentError && (
                  <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {paymentError}
                  </p>
                )}
              </StepCard>
            )}
          </div>

          {/* ── Right: Order Summary ── */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 rounded-2xl p-6"
              style={{ background: 'white', border: '1px solid var(--color-brand-100)', boxShadow: 'var(--shadow-md)' }}>
              <h2 className="font-display font-bold text-lg mb-5"
                style={{ color: 'var(--color-ink)' }}>Order Summary</h2>

              {/* Items */}
              <div className="space-y-2 mb-5 max-h-44 overflow-y-auto"
                style={{ borderBottom: '1px solid var(--color-neutral-100)', paddingBottom: '1rem' }}>
                {cartItems.map(item => (
                  <div key={item.ProductId} className="flex justify-between text-sm">
                    <span style={{ color: 'var(--color-ink-secondary)' }}>
                      {item.ProductName}
                      <span className="font-semibold ml-1" style={{ color: 'var(--color-ink)' }}>
                        ×{item.Quantity}
                      </span>
                    </span>
                    <span className="font-medium" style={{ color: 'var(--color-ink)' }}>
                      ₹{(Number(item.Price || 0) * Number(item.Quantity || 1)).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="mb-5" style={{ borderBottom: '1px solid var(--color-neutral-100)', paddingBottom: '1rem' }}>
                {!couponApplied ? (
                  <>
                    <div className="mb-3">
                      <div
                        className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--color-ink-secondary)' }}
                      >
                        <span>Available coupons</span>
                        <span className="normal-case tracking-normal" style={{ color: 'var(--color-ink-muted)' }}>
                          {`${availableCoupons.length} available`}
                        </span>
                      </div>
                      <div className="relative" ref={couponDropdownRef}>
                        <button
                          id="checkout-coupon-select"
                          ref={couponDropdownTriggerRef}
                          type="button"
                          aria-label={availableCoupons.length ? 'Choose an available coupon' : 'No active coupons available'}
                          aria-expanded={couponDropdownOpen}
                          aria-controls="checkout-coupon-options"
                          disabled={availableCoupons.length === 0}
                          onClick={() => setCouponDropdownOpen(open => !open)}
                          className="flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
                          style={{
                            borderColor: couponDropdownOpen ? 'var(--color-gold-500)' : 'var(--color-neutral-300)',
                            background: 'var(--color-neutral-50)',
                            color: 'var(--color-ink)',
                            boxShadow: couponDropdownOpen ? '0 0 0 3px rgba(214, 174, 101, 0.15)' : 'none',
                          }}
                        >
                          <Tag
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0"
                            style={{ color: 'var(--color-gold-600)' }}
                          />
                          <span className="flex-1 text-sm font-medium">
                            {availableCoupons.length
                              ? 'Choose a coupon to save'
                              : 'No active coupons available'}
                          </span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`h-4 w-4 shrink-0 transition-transform ${couponDropdownOpen ? 'rotate-180' : ''}`}
                            style={{ color: 'var(--color-ink-muted)' }}
                          />
                        </button>
                        {couponDropdownOpen && availableCoupons.length > 0 && (
                          <div
                            id="checkout-coupon-options"
                            role="group"
                            aria-label="Available coupon offers"
                            className="absolute left-0 right-0 top-full z-30 mt-2 max-h-64 overflow-y-auto rounded-xl border p-1.5"
                            style={{
                              borderColor: 'var(--color-neutral-200)',
                              background: 'white',
                              boxShadow: 'var(--shadow-lg)',
                            }}
                          >
                            {availableCoupons.map(coupon => (
                              <button
                                key={coupon.id}
                                type="button"
                                onClick={() => {
                                  setCouponDropdownOpen(false);
                                  couponDropdownTriggerRef.current?.focus();
                                  handleApplyCoupon(coupon.code);
                                }}
                                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2"
                                style={{ '--tw-ring-color': 'rgba(214, 174, 101, 0.5)' }}
                              >
                                <span className="min-w-0 truncate text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                                  {coupon.code}
                                </span>
                                <span
                                  className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold"
                                  style={{ background: 'var(--color-gold-50)', color: 'var(--color-gold-800)' }}
                                >
                                  {coupon.discountType === 'percentage'
                                    ? `${coupon.discountValue}% off`
                                    : `₹${coupon.discountValue} off`}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                        Select an offer to validate and apply it to your order.
                      </p>
                    </div>
                    <div className="mb-2 text-xs font-medium" style={{ color: 'var(--color-ink-muted)' }}>
                      Or enter a promo code
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={e => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="Promo code"
                        className="input-premium flex-1 text-sm"
                      />
                      <button onClick={handleApplyCoupon}
                        className="px-4 py-2 rounded-xl text-sm font-semibold"
                        style={{ background: 'var(--color-brand-900)', color: 'white' }}>
                        Apply
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl text-sm"
                    style={{ background: '#E8F5EE', border: '1px solid #9FD3B8' }}>
                    <div>
                      <span className="font-bold px-2 py-0.5 rounded-md" style={{ color: '#145A1F', background: '#D2EFDE' }}>{couponCode}</span>
                      <span className="ml-2 text-xs font-semibold" style={{ color: '#1B5E20' }}>
                        −₹{Number(couponDiscount || 0).toFixed(0)} off
                      </span>
                    </div>
                    <button onClick={handleRemoveCoupon}
                      className="text-xs font-bold" style={{ color: '#1B5E20' }}>✕</button>
                  </div>
                )}
              </div>

              {/* Price breakdown */}
              <div className="space-y-2 text-sm mb-5">
                <SummaryRow label="Subtotal" value={`₹${subtotal.toFixed(0)}`} />
                <SummaryRow label="Shadowfax shipping" value={shadowfaxQuote ? `₹${shippingCost.toFixed(2)}` : 'Check pincode'} />
                {/* <SummaryRow label="GST (18%)" value={`₹${gst.toFixed(0)}`} /> */}
                {codFee > 0 && (
                  <SummaryRow label="COD Fee" value={`₹${codFee}`} />
                )}
                {couponApplied && (
                  <SummaryRow label="Discount" value={`−₹${Number(couponDiscount || 0).toFixed(0)}`} accent />
                )}
              </div>

              {/* Total */}
              <div className="flex justify-between items-center pt-3"
                style={{ borderTop: '2px solid var(--color-brand-100)' }}>
                <span className="font-display font-bold text-base"
                  style={{ color: 'var(--color-ink)' }}>Total</span>
                <span className="font-display font-black text-2xl"
                  style={{ color: 'var(--color-brand-700)' }}>₹{total.toFixed(0)}</span>
              </div>

              {/* COD removed — only online payments supported */}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

/* ── Small reusable components ─────────────────────────────────────────────── */
const AddressDropdown = ({ id, label, value, options, placeholder, onChange, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const filteredOptions = options
    .filter(option => option.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.localeCompare(b));

  useEffect(() => {
    if (!isOpen) return undefined;
    searchRef.current?.focus();
    const closeOnOutsideClick = event => {
      if (!dropdownRef.current?.contains(event.target)) {
        setIsOpen(false);
        setQuery('');
      }
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const selectOption = option => {
    onChange(option);
    setIsOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        aria-label={`Select ${label}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        disabled={disabled}
        onClick={() => {
          setQuery('');
          setIsOpen(open => !open);
        }}
        className={`input-premium flex w-full items-center justify-between gap-3 text-left ${
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        }`}
      >
        <span className="truncate" style={{ color: value ? 'var(--color-ink)' : 'var(--color-ink-muted)' }}>
          {value || placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          style={{ color: 'var(--color-ink-muted)' }}
        />
      </button>
      {isOpen && (
        <div
          id={`${id}-options`}
          role="dialog"
          aria-label={`Select ${label.toLowerCase()}`}
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border"
          style={{
            borderColor: 'var(--color-neutral-200)',
            background: 'white',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div className="border-b p-2.5" style={{ borderColor: 'var(--color-neutral-100)' }}>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--color-ink-muted)' }}
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={`Search ${label.toLowerCase()}...`}
                aria-label={`Search ${label.toLowerCase()}`}
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2"
                style={{
                  borderColor: 'var(--color-neutral-200)',
                  color: 'var(--color-ink)',
                  '--tw-ring-color': 'rgba(214, 174, 101, 0.25)',
                }}
              />
            </div>
          </div>
          <div className="max-h-56 overflow-y-auto p-1.5" role="group" aria-label={`${label} options`}>
            {filteredOptions.length ? filteredOptions.map(option => (
              <button
                key={option}
                type="button"
                aria-pressed={value === option}
                onClick={() => selectOption(option)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2"
                style={{
                  background: value === option ? 'var(--color-brand-50)' : 'transparent',
                  color: value === option ? 'var(--color-brand-700)' : 'var(--color-ink-secondary)',
                  '--tw-ring-color': 'rgba(214, 174, 101, 0.35)',
                }}
              >
                <span>{option}</span>
                {value === option && <Check aria-hidden="true" className="h-4 w-4" style={{ color: 'var(--color-gold-600)' }} />}
              </button>
            )) : (
              <p className="px-3 py-4 text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>
                No matching {label.toLowerCase()} found
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const StepCard = ({ title, step, current, onEdit, children }) => (
  <div className="rounded-2xl p-6 md:p-7"
    style={{ background: 'white', border: '1px solid var(--color-brand-100)', boxShadow: 'var(--shadow-sm)' }}>
    <div className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
          style={{ background: 'var(--color-brand-600)', color: 'white' }}>
          {current > step ? <Check className="w-4 h-4" /> : step}
        </div>
        <h2 className="font-display font-bold text-lg" style={{ color: 'var(--color-ink)' }}>
          {title}
        </h2>
      </div>
      {current > step && onEdit && (
        <button onClick={onEdit}
          className="text-xs font-semibold underline"
          style={{ color: 'var(--color-brand-600)' }}>
          Edit
        </button>
      )}
    </div>
    {children}
  </div>
);

const Field = ({ label, required, error, children }) => (
  <div>
    <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
      style={{ color: 'var(--color-ink-secondary)' }}>
      {label}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
  </div>
);

const RadioDot = ({ checked }) => (
  <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0"
    style={{
      borderColor: checked ? 'var(--color-brand-500)' : 'var(--color-neutral-300)',
      background: 'transparent',
    }}>
    {checked && (
      <div className="w-2.5 h-2.5 rounded-full"
        style={{ background: 'var(--color-brand-500)' }} />
    )}
  </div>
);

const SummaryRow = ({ label, value, accent }) => (
  <div className="flex justify-between">
    <span style={{ color: 'var(--color-ink-muted)' }}>{label}</span>
    <span className="font-medium"
      style={{ color: accent ? 'var(--color-brand-600)' : 'var(--color-ink)' }}>
      {value}
    </span>
  </div>
);

export default CheckoutPage;
