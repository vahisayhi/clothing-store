import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MAX_CART_QUANTITY } from '../../config/shop.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import Button from '../ui/Button.jsx';

const REFRESH_CODES = ['INSUFFICIENT_STOCK', 'OUT_OF_STOCK', 'VARIANT_UNAVAILABLE'];

export default function AddToCart({ variant }) {
  const { status, user } = useAuth();
  const { cart, status: cartStatus, addItem, refresh } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const variantId = variant?.id;

  useEffect(() => {
    setQuantity(1);
    setFeedback(null);
  }, [variantId]);

  if (user?.role === 'ADMIN') {
    return <p className="add-to-cart__note">Admin accounts cannot place orders. Log in with a customer account to shop.</p>;
  }

  const inCart = cart?.items.find((item) => item.variant.id === variantId)?.quantity ?? 0;
  const maxAddable = variant ? Math.max(0, Math.min(MAX_CART_QUANTITY, variant.stockQuantity) - inCart) : 0;
  const qty = Math.min(quantity, Math.max(maxAddable, 1));
  const waiting = status === 'loading' || status === 'error' || cartStatus === 'loading';
  const disabled = !variant || maxAddable === 0 || busy || waiting;

  async function onAdd() {
    if (busyRef.current) return;
    if (status !== 'authenticated') {
      navigate('/login', { state: { from: location } });
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await addItem(variant.id, qty);
      setFeedback({ tone: 'success', text: `Added ${qty} to your cart.` });
      setQuantity(1);
    } catch (error) {
      setFeedback({ tone: 'error', text: error.message });
      if (REFRESH_CODES.includes(error.code)) refresh();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="add-to-cart">
      <div className="add-to-cart__row">
        <div className="qty" role="group" aria-label="Quantity">
          <button type="button" aria-label="Decrease quantity" disabled={disabled || qty <= 1} onClick={() => setQuantity(qty - 1)}>−</button>
          <output aria-live="polite">{qty}</output>
          <button type="button" aria-label="Increase quantity" disabled={disabled || qty >= maxAddable} onClick={() => setQuantity(qty + 1)}>+</button>
        </div>
        <Button loading={busy} disabled={disabled} onClick={onAdd}>Add to cart</Button>
      </div>

      {variant && maxAddable === 0 && inCart > 0 && (
        <p className="add-to-cart__note">
          You already have the maximum available in your cart. <Link to="/cart">View cart</Link>
        </p>
      )}
      {feedback && (
        <p className={`inline-notice inline-notice--${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>
          {feedback.text}
          {feedback.tone === 'success' && <Link to="/cart">View cart</Link>}
        </p>
      )}
    </div>
  );
}