import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import CancelOrderButton from '../components/order/CancelOrderButton.jsx';
import OrderItemList from '../components/order/OrderItemList.jsx';
import OrderStatus from '../components/order/OrderStatus.jsx';
import OrderStatusTimeline from '../components/order/OrderStatusTimeline.jsx';
import OrderSummary from '../components/order/OrderSummary.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getOrder } from '../services/order.service.js';
import { formatDateTime } from '../utils/date.js';
import { isNotFound } from '../utils/errors.js';

export default function OrderDetailPage() {
  const { id } = useParams();
  const valid = /^\d{1,10}$/.test(id);
  const { data, error, reload } = useAsync((signal) => (valid ? getOrder(id, signal) : Promise.resolve(null)), [id]);
  const [cancelled, setCancelled] = useState(null);

  useEffect(() => setCancelled(null), [id]);

  const order = cancelled && String(cancelled.id) === id ? cancelled : data;
  usePageTitle(order ? `Order ${order.orderNumber}` : 'Order');

  if (!valid || (error && isNotFound(error))) {
    return (
      <StatusPage code="404" title="Order not found" message="We could not find this order on your account.">
        <ButtonLink to="/orders">Back to orders</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState fullPage title="We could not load this order" message={error.message} onRetry={reload} />;
  if (!order || String(order.id) !== id) return <LoadingState fullPage label="Loading your order…" />;

  const canCancel = order.status === 'PENDING' && order.canCancel;

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Orders', to: '/orders' }, { label: order.orderNumber }]} />

      <header className="order-head">
        <p className="eyebrow">Order</p>
        <h1 className="order-head__title">{order.orderNumber}</h1>
        <p className="order-head__meta">
          <span>Placed {formatDateTime(order.createdAt)}</span>
          <OrderStatus status={order.status} />
        </p>
      </header>

      {cancelled && <p className="inline-notice inline-notice--success" role="status">Your order has been cancelled.</p>}

      <div className="cart-layout">
        <div className="order-main">
          <section>
            <h2 className="checkout-block__title">Order progress</h2>
            <OrderStatusTimeline status={order.status} history={order.statusHistory} />
          </section>
          <section>
            <h2 className="checkout-block__title">Items ({order.itemCount})</h2>
            <OrderItemList items={order.items} />
          </section>
        </div>

        <OrderSummary order={order}>
          {canCancel && <CancelOrderButton order={order} onCancelled={setCancelled} onStale={reload} />}
          <ButtonLink to="/orders" variant={canCancel ? 'link' : 'secondary'} block={!canCancel}>Back to orders</ButtonLink>
        </OrderSummary>
      </div>
    </section>
  );
}