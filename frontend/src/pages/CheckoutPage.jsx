import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import OrderTotals from '../components/cart/OrderTotals.jsx';
import SummaryLine from '../components/cart/SummaryLine.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import Button, { ButtonLink } from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import TextArea from '../components/ui/TextArea.jsx';
import TextField from '../components/ui/TextField.jsx';
import { estimateShipping } from '../config/shop.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { getFieldErrors } from '../services/api.js';
import { createOrder } from '../services/order.service.js';
import { cartIssueLabel, problemLabel } from '../utils/cartIssues.js';
import { validateAddress, validateNote, validateReceiverName, validateReceiverPhone } from '../utils/checkoutValidation.js';
import { compact } from '../utils/validators.js';

const validate = (form) =>
  compact({
    receiverName: validateReceiverName(form.receiverName),
    receiverPhone: validateReceiverPhone(form.receiverPhone),
    shippingAddress: validateAddress(form.shippingAddress),
    note: validateNote(form.note),
  });

export default function CheckoutPage() {
  usePageTitle('Checkout');
  const { user } = useAuth();
  const { status, cart, error: cartError, refresh } = useCart();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({
    receiverName: user?.fullName ?? '',
    receiverPhone: user?.phone ?? '',
    shippingAddress: user?.defaultAddress ?? '',
    note: '',
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [problems, setProblems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (status === 'ready' || status === 'error') refresh();
  }, []);

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  async function onSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    submittingRef.current = true;
    setSubmitting(true);
    setProblems([]);
    try {
      const order = await createOrder({
        receiverName: form.receiverName.trim(),
        receiverPhone: form.receiverPhone.trim(),
        shippingAddress: form.shippingAddress.trim(),
        paymentMethod: 'COD',
        ...(form.note.trim() && { note: form.note.trim() }),
      });
      navigate(`/order-success/${order.id}`, { replace: true });
      refresh();
    } catch (failure) {
      const stock = Array.isArray(failure.details) ? failure.details.filter((item) => item.cartItemId !== undefined) : [];
      if (stock.length > 0) {
        setProblems(stock);
        refresh();
      } else {
        const fieldErrors = getFieldErrors(failure);
        setErrors(fieldErrors);
        setFormError(Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : failure.message);
        if (failure.code === 'CART_EMPTY') refresh();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!cart) {
    return cartError ? (
      <ErrorState fullPage title="We could not load your cart" message={cartError.message} onRetry={refresh} />
    ) : (
      <LoadingState fullPage label="Preparing checkout…" />
    );
  }

  if (cart.items.length === 0) {
    return (
      <section className="container page-section">
        <EmptyState
          title="Your cart is empty"
          message="Add something to your cart before checking out."
          action={<ButtonLink to="/products">Continue shopping</ButtonLink>}
        />
      </section>
    );
  }

  const shipping = estimateShipping(cart.subtotal);
  const problemByItem = new Map(problems.map((problem) => [problem.cartItemId, problem]));

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />
      <SectionHeading as="h1" eyebrow="Almost there" title="Check" outline="out" />

      <div className="cart-layout">
        <form className="checkout-form" onSubmit={onSubmit} noValidate aria-busy={submitting}>
          {problems.length > 0 && (
            <div className="inline-notice inline-notice--error" role="alert">
              <p><strong>Some items cannot be ordered as they are.</strong></p>
              <ul>
                {problems.map((problem) => <li key={problem.cartItemId}>{problem.message}</li>)}
              </ul>
              <ButtonLink to="/cart" variant="secondary" size="sm">Return to cart</ButtonLink>
            </div>
          )}
          {problems.length === 0 && cart.hasIssues && (
            <p className="inline-notice inline-notice--error" role="alert">
              Some items in your cart need attention. <Link to="/cart">Review your cart</Link>
            </p>
          )}
          {formError && <p className="inline-notice inline-notice--error" role="alert">{formError}</p>}

          <div className="checkout-block">
            <h2 className="checkout-block__title">Delivery details</h2>
            <TextField label="Receiver name" name="receiverName" autoComplete="name" value={form.receiverName} onChange={onChange} error={errors.receiverName} />
            <TextField label="Phone number" name="receiverPhone" type="tel" autoComplete="tel" value={form.receiverPhone} onChange={onChange} error={errors.receiverPhone} hint="For example 0912345678" />
            <TextArea label="Shipping address" name="shippingAddress" autoComplete="street-address" rows={3} value={form.shippingAddress} onChange={onChange} error={errors.shippingAddress} hint="House number, street, district and city" />
            <TextArea label="Note (optional)" name="note" rows={2} value={form.note} onChange={onChange} error={errors.note} />
          </div>

          <div className="checkout-block">
            <h2 className="checkout-block__title">Payment</h2>
            <div className="payment-option">
              <p><strong>Cash on delivery</strong></p>
              <p className="field__hint">Pay in cash when your order arrives. No online payment is taken.</p>
            </div>
          </div>

          <Button type="submit" block loading={submitting} disabled={cart.hasIssues}>Place order</Button>
        </form>

        <aside className="cart-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="summary-lines">
            {cart.items.map((item) => {
              const problem = problemByItem.get(item.id);
              return (
                <SummaryLine
                  key={item.id}
                  imageUrl={item.product.image?.url}
                  name={item.product.name}
                  to={`/products/${item.product.slug}`}
                  details={`${item.variant.colorName} · Size ${item.variant.size}`}
                  quantity={item.quantity}
                  total={item.subtotal}
                  flag={problem ? problemLabel(problem) : cartIssueLabel(item)}
                />
              );
            })}
          </ul>
          <OrderTotals subtotal={cart.subtotal} shippingFee={shipping} total={cart.subtotal + shipping} estimated />
          <p className="cart-summary__fine">Shipping and the final total are confirmed when the order is placed.</p>
          <Link to="/cart" className="cart-summary__link">Edit cart</Link>
        </aside>
      </div>
    </section>
  );
}