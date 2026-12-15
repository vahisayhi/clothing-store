import { useEffect, useState } from 'react';
import CartItem from '../components/cart/CartItem.jsx';
import OrderTotals from '../components/cart/OrderTotals.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import Button, { ButtonLink } from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import { estimateShipping, FREE_SHIPPING_THRESHOLD } from '../config/shop.js';
import { useCart } from '../context/CartContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatPrice } from '../utils/format.js';

const REFRESH_CODES = ['INSUFFICIENT_STOCK', 'OUT_OF_STOCK', 'VARIANT_UNAVAILABLE', 'CART_ITEM_NOT_FOUND'];

export default function CartPage() {
  usePageTitle('Cart');
  const { status, cart, error, refresh, updateItem, removeItem } = useCart();
  const [pending, setPending] = useState({});
  const [itemErrors, setItemErrors] = useState({});

  useEffect(() => {
    if (status === 'ready' || status === 'error') refresh();
  }, []);

  async function run(id, action) {
    setPending((current) => ({ ...current, [id]: true }));
    setItemErrors((current) => ({ ...current, [id]: '' }));
    try {
      await action();
    } catch (failure) {
      setItemErrors((current) => ({ ...current, [id]: failure.message }));
      if (REFRESH_CODES.includes(failure.code)) refresh();
    } finally {
      setPending((current) => ({ ...current, [id]: false }));
    }
  }

  if (!cart) {
    return error ? (
      <ErrorState fullPage title="We could not load your cart" message={error.message} onRetry={refresh} />
    ) : (
      <LoadingState fullPage label="Loading your cart…" />
    );
  }

  const shipping = estimateShipping(cart.subtotal);
  const remaining = FREE_SHIPPING_THRESHOLD - cart.subtotal;

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />
      <SectionHeading as="h1" eyebrow="Your bag" title="Shopping" outline="cart" />

      {cart.items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          message="Discover something you love in the collection."
          action={<ButtonLink to="/products">Continue shopping</ButtonLink>}
        />
      ) : (
        <div className="cart-layout">
          <ul className="cart-list">
            {cart.items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                busy={Boolean(pending[item.id])}
                error={itemErrors[item.id]}
                onQuantity={(quantity) => run(item.id, () => updateItem(item.id, quantity))}
                onRemove={() => run(item.id, () => removeItem(item.id))}
              />
            ))}
          </ul>

          <aside className="cart-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            <OrderTotals subtotal={cart.subtotal} shippingFee={shipping} total={cart.subtotal + shipping} estimated />
            {remaining > 0 && <p className="cart-summary__hint">Add {formatPrice(remaining)} more for complimentary shipping.</p>}
            <p className="cart-summary__fine">Shipping is confirmed when you place the order.</p>
            {cart.hasIssues ? (
              <>
                <p className="inline-notice inline-notice--error" role="alert">Some items need attention. Fix or remove them to continue.</p>
                <Button block disabled>Proceed to checkout</Button>
              </>
            ) : (
              <ButtonLink to="/checkout" block>Proceed to checkout</ButtonLink>
            )}
            <ButtonLink to="/products" variant="secondary" block>Continue shopping</ButtonLink>
          </aside>
        </div>
      )}
    </section>
  );
}