/**
 * useCart.js — Cart hook
 * Uses cartService (which proxies to backendServices.cartService).
 * Falls back to localStorage when unauthenticated.
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getToken } from '../api/apiClient';
import { useAuthContext } from '../context/AuthContext';
import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart as clearCartAPI,
} from '../services/cartService';

const getProductId = product => {
  const id = product?._id ?? product?.ProductId ?? product?.id ?? product?.productId;
  return id == null ? '' : String(id);
};

export const useCart = () => {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuthContext();
  const [cartItems, setCartItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cart') || '[]'); }
    catch { return []; }
  });
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const isAuthenticated         = !!user && !!getToken();
  const pendingAdds = useRef(new Set());
  const cartMutationVersion = useRef(0);

  const syncCart = useCallback(async () => {
    if (!getToken()) return;
    const requestVersion = cartMutationVersion.current;
    setLoading(true); setError(null);
    try {
      const data = await getCart();
      if (requestVersion === cartMutationVersion.current) setCartItems(data);
    } catch (err) {
      setError(err.message || 'Failed to sync cart');
    } finally { setLoading(false); }
  }, []);

  // Persist to localStorage as a cache
  useEffect(() => {
    try { localStorage.setItem('cart', JSON.stringify(cartItems)); }
    catch { /* ignore */ }
  }, [cartItems]);

  // Sync with server on mount when authenticated
  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) syncCart();
  }, [authLoading, isAuthenticated, syncCart]);

  const addItem = useCallback(async (product, quantity = 1) => {
    if (authLoading) {
      toast.error('Please wait while your account is being verified');
      return false;
    }

    if (!getToken()) {
      toast.error('Please log in to add items to your cart', { icon: '🔒' });
      navigate('/login', { state: { from: window.location.pathname } });
      return false;
    }

    if (!isAuthenticated) {
      const message = 'Your account could not be verified. Please sign in again.';
      setError(message);
      toast.error(message);
      return false;
    }

    const productId = getProductId(product);
    const qty = Number(quantity);
    if (!productId || !Number.isInteger(qty) || qty < 1) {
      const message = 'Unable to identify this product. Please refresh the page and try again.';
      setError(message);
      toast.error(message);
      return false;
    }

    if (pendingAdds.current.has(productId)) return false;
    pendingAdds.current.add(productId);
    cartMutationVersion.current += 1;
    setError(null);

    const previousItem = cartItems.find(item => getProductId(item) === productId);
    const previousQuantity = previousItem
      ? Number(previousItem.quantity ?? previousItem.Quantity ?? 1)
      : 0;
    setCartItems(prev => {
      const existing = prev.find(item => getProductId(item) === productId);
      if (existing) {
        return prev.map(item => getProductId(item) === productId
          ? {
              ...item,
              quantity: Number(item.quantity ?? item.Quantity ?? 1) + qty,
              Quantity: Number(item.Quantity ?? item.quantity ?? 1) + qty,
            }
          : item
        );
      }
      return [...prev, {
        ...product,
        ProductId: productId,
        id: productId,
        quantity: qty,
        Quantity: qty,
      }];
    });

    setLoading(true);
    try {
      const serverItems = await addToCart(productId, qty);
      const serverItem = serverItems.find(item => getProductId(item) === productId);
      if (serverItem) {
        setCartItems(prev => {
          const exists = prev.some(item => getProductId(item) === productId);
          return exists
            ? prev.map(item => getProductId(item) === productId ? { ...item, ...serverItem } : item)
            : [...prev, serverItem];
        });
      }
      toast.success('Item added to cart!', { icon: '✨' });
      return true;
    } catch (err) {
      const errorMsg = err.message || 'Failed to add item to cart';
      setError(errorMsg);
      setCartItems(prev => {
        if (previousQuantity === 0) {
          return prev.filter(item => getProductId(item) !== productId);
        }
        return prev.map(item => getProductId(item) === productId
          ? { ...item, quantity: previousQuantity, Quantity: previousQuantity }
          : item
        );
      });
      toast.error(errorMsg, { icon: '❌' });
      return false;
    } finally {
      pendingAdds.current.delete(productId);
      setLoading(false);
    }
  }, [authLoading, cartItems, isAuthenticated, navigate]);

  const removeItem = useCallback(async (productId) => {
    if (isAuthenticated) {
      setLoading(true); setError(null);
      try { await removeFromCart(productId); }
      catch (err) { setError(err.message || 'Failed to remove from cart'); setLoading(false); return; }
      finally { setLoading(false); }
    }
    cartMutationVersion.current += 1;
    setCartItems(prev =>
      prev.filter(i => getProductId(i) !== String(productId))
    );
  }, [isAuthenticated]);

  const updateItem = useCallback(async (productId, quantity) => {
    if (quantity <= 0) { removeItem(productId); return; }
    if (isAuthenticated) {
      setLoading(true); setError(null);
      try { await updateCartItem(productId, quantity); }
      catch (err) { setError(err.message || 'Failed to update cart'); setLoading(false); return; }
      finally { setLoading(false); }
    }
    cartMutationVersion.current += 1;
    setCartItems(prev =>
      prev.map(i =>
        getProductId(i) === String(productId)
          ? { ...i, quantity, Quantity: quantity }
          : i
      )
    );
  }, [isAuthenticated, removeItem]);

  const clearCart = useCallback(async () => {
    if (isAuthenticated) {
      setLoading(true); setError(null);
      try { await clearCartAPI(); }
      catch (err) { setError(err.message || 'Failed to clear cart'); setLoading(false); return; }
      finally { setLoading(false); }
    }
    cartMutationVersion.current += 1;
    setCartItems([]);
  }, [isAuthenticated]);

  const getTotal = useCallback(() =>
    cartItems.reduce((t, i) => t + (i.price || i.Price || 0) * (i.quantity || i.Quantity || 1), 0),
  [cartItems]);

  const getCount = useCallback(() =>
    cartItems.reduce((c, i) => c + (i.quantity || i.Quantity || 1), 0),
  [cartItems]);

  const isInCart = useCallback((productId) =>
    cartItems.some(i => getProductId(i) === String(productId)),
  [cartItems]);

  return { cartItems, loading, error, addItem, updateItem, removeItem, clearCart, getTotal, getCount, isInCart, syncCart };
};

export default useCart;
