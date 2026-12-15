import { useParams } from 'react-router-dom';
import OrderTotals from '../components/cart/OrderTotals.jsx';
import SummaryLine from '../components/cart/SummaryLine.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getOrder } from '../services/order.service.js';
import { formatDateTime } from '../utils/date.js';
import { isNotFound } from '../utils/errors.js';
import { ORDER_STATUS_LABELS, PAYMENT_LABELS } from '../utils/orderLabels.js';

export default function OrderSuccessPage() {
  const { id } = useParams();
  const valid = /^\d{1,10}$/.test(id);
  const { data: order, error, reload } = useAsync((signal) => (valid ? getOrder(id, signal) : Promise.resolve(null)), [id]);
  usePageTitle(order ? `Order ${order.orderNumber}` : 'Order');

  const notFound = (
    <StatusPage code="404" title="Order not found" message="We could not find this order on your account.">
      <ButtonLink to="/products">Continue shopping</ButtonLink>
    </StatusPage>
  );

  if (!valid || (error && isNotFound(error))) return notFound;
  if (error) return <ErrorState fullPage title="We could not load your order" message={error.message} onRetry={reload} />;
  if (!order || String(order.id) !== id) return <LoadingState fullPage label="Loading your order…" />;

  return (
    <section className="container page-section">
      <header className="success-head">
        <SectionHeading as="h1" eyebrow="Thank you" title="Order" outline="received" />
        <p>
          Your order <strong>{order.orderNumber}</strong> has been placed. {order.paymentMethod === 'COD' && 'You will pay in cash when it is delivered.'}
        </p>
      </header>

      <div className="cart-layout">
        <div>
          <h2 className="checkout-block__title">Items ({order.itemCount})</h2>
          <ul className="summary-lines">
            {order.items.map((item) => (
              <SummaryLine
                key={item.id}
                imageUrl={item.imageUrl}
                name={item.productName}
                to={item.productSlug ? `/products/${item.productSlug}` : null}
                details={`${item.colorName} · Size ${item.size}`}
                quantity={item.quantity}
                total={item.subtotal}
              />
            ))}
          </ul>
        </div>

        <aside className="cart-summary" aria-label="Order details">
          <h2>Order details</h2>
          <dl className="details">
            <div><dt className="eyebrow">Order number</dt><dd>{order.orderNumber}</dd></div>
            <div><dt className="eyebrow">Status</dt><dd>{ORDER_STATUS_LABELS[order.status] ?? order.status}</dd></div>
            <div><dt className="eyebrow">Placed</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
            <div><dt className="eyebrow">Payment</dt><dd>{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</dd></div>
            <div><dt className="eyebrow">Receiver</dt><dd>{order.receiverName}</dd></div>
            <div><dt className="eyebrow">Phone</dt><dd>{order.receiverPhone}</dd></div>
            <div><dt className="eyebrow">Address</dt><dd>{order.shippingAddress}</dd></div>
            {order.note && <div><dt className="eyebrow">Note</dt><dd>{order.note}</dd></div>}
          </dl>
          <OrderTotals subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.totalAmount} />
          <div className="success-actions">
            <ButtonLink to="/products" block>Continue shopping</ButtonLink>
            <ButtonLink to="/orders" variant="secondary" block>View my orders</ButtonLink>
          </div>
        </aside>
      </div>
    </section>
  );
}