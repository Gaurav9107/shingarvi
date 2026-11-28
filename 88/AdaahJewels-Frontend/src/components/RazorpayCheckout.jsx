/**
 * RazorpayCheckout.jsx
 *
 * Handles the full Razorpay payment flow:
 *   1. Create backend order  → POST /api/payment/create-order
 *   2. Open Razorpay modal
 *   3. On success → verify   → POST /api/payment/verify-payment
 *   4. On verified → call onSuccess(paymentId)
 *   5. On failure  → call onFailure(error)
 *
 * Usage:
 *   <RazorpayCheckout
 *     amount={total}           // in INR (whole number)
 *     shippingAddress={shippingAddress} // server-side payment snapshot
 *     customerName="John Doe"
 *     customerEmail="john@example.com"
 *     customerPhone="9876543210"
 *     onSuccess={(paymentId) => navigate('/order-confirmation/' + orderId)}
 *     onFailure={(err) => toast.error(err)}
 *   />
 */

import { useState, useCallback, useRef } from 'react';
import { paymentService } from '../api/backendServices';
import toast from 'react-hot-toast';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const script   = document.createElement('script');
    script.src     = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload  = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const RazorpayCheckout = ({
  amount,
  deliveryMethod,
  orderId,
  shippingAddress,
  couponCode,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
  onFailure,
  children,
  disabled = false,
  onBeforePayment,
  className = '',
}) => {
  const [loading, setLoading] = useState(false);
  const paymentFailureRef = useRef('');

  const handlePayment = useCallback(async () => {
    if (loading || disabled) return;
    if (onBeforePayment && onBeforePayment() === false) return;
    paymentFailureRef.current = '';
    setLoading(true);
    try {
      // 1. Load Razorpay SDK
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Razorpay SDK failed to load. Check your internet connection.');

      // 2. Get Razorpay public key
      const razorpayKey = await paymentService.getRazorpayKey();

      // 3. Backend prices the authenticated cart and creates the Razorpay order.
      const rzpOrder = await paymentService.createRazorpayOrder(shippingAddress, couponCode, deliveryMethod);

      // 5. Open Razorpay modal
      const options = {
        key:          razorpayKey,
        amount:       rzpOrder.amount,    // in paise (backend already did *100)
        currency:     rzpOrder.currency || 'INR',
        name:         'SHINGARVI',
        description:  `Order #${orderId}`,
        order_id:     rzpOrder.id,
        prefill: {
          name:    customerName  || '',
          email:   customerEmail || '',
          contact: customerPhone || '',
        },
        theme: { color: '#b8860b' },     // gold to match jewellery brand

        handler: async (response) => {
          // 5. Verify payment on backend
          try {
            const verified = await paymentService.verifyPayment({
              razorpay_order_id:   response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature:  response.razorpay_signature,
            });

            if (verified.success) {
              toast.success('Payment successful!');
              onSuccess?.(verified);
            } else {
              throw new Error('Payment verification failed');
            }
          } catch (err) {
            const msg = err.response?.data?.message || err.message || 'Verification failed';
            toast.error(msg);
            onFailure?.(msg);
          }
        },

        modal: {
          ondismiss: () => {
            setLoading(false);
            if (paymentFailureRef.current) {
              onFailure?.(paymentFailureRef.current);
              return;
            }
            toast.error('Payment cancelled');
            onFailure?.('Payment cancelled by user');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (response) => {
        const failure = response.error || {};
        const details = [
          failure.description,
          failure.code ? `code: ${failure.code}` : '',
          failure.reason ? `reason: ${failure.reason}` : '',
          failure.step ? `step: ${failure.step}` : '',
          failure.source ? `source: ${failure.source}` : '',
        ].filter(Boolean);
        const msg = details.join(' — ') || 'Payment failed';
        paymentFailureRef.current = msg;
        toast.error(msg);
        onFailure?.(msg);
      });
      rzp.open();

    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Payment initiation failed';
      toast.error(msg);
      onFailure?.(msg);
    } finally {
      setLoading(false);
    }
  }, [couponCode, customerEmail, customerName, customerPhone, deliveryMethod, disabled, loading, onBeforePayment, onFailure, onSuccess, orderId, shippingAddress]);

  return (
    <button
      type="button"
      onClick={handlePayment}
      disabled={disabled || loading}
      className={className || "w-full px-4 py-3 bg-amber-700 hover:bg-amber-800 disabled:bg-gray-400 text-white rounded-lg font-bold transition flex items-center justify-center gap-2"}
    >
      {loading ? (
        <>
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
          Initiating Payment...
        </>
      ) : (
        children || `Pay ₹${amount.toFixed(2)}`
      )}
    </button>
  );
};

export default RazorpayCheckout;
