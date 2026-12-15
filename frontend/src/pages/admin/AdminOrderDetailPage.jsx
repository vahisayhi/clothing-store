import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import StatusChanger from '../../components/admin/orders/StatusChanger.jsx';
import OrderItemList from '../../components/order/OrderItemList.jsx';
import OrderStatus from '../../components/order/OrderStatus.jsx';
import OrderStatusTimeline from '../../components/order/OrderStatusTimeline.jsx';
import OrderSummary from '../../components/order/OrderSummary.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import StatusPage from '../../components/ui/StatusPage.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getAdminOrder } from '../../services/admin.service.js';
import { formatDateTime } from '../../utils/date.js';
import { isNotFound } from '../../utils/errors.js';

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const valid = /^\d{1,10}$/.test(id);
  const { data: order, error, reload } = useAsync((signal) => (valid ? getAdminOrder(id, signal) : Promise.resolve(null)), [id]);
  const [flash, setFlash] = useState('');
  usePageTitle(order ? `Admin · ${order.orderNumber}` : 'Admin · Order');

  if (!valid || (error && isNotFound(error))) {
    return (
      <StatusPage code="404" title="Order not found" message="This order does not exist.">
        <ButtonLink to="/admin/orders">Back to orders</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState title="We could not load this order" message={error.message} onRetry={reload} />;
  if (!order || String(order.id) !== id) return <LoadingState label="Loading the order…" />;

  const changed = (message) => {
    setFlash(message ?? '');
    reload();
  };

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Order" title={order.orderNumber} actions={<Link className="table__link" to="/admin/orders">Back to orders</Link>}>
        Placed {formatDateTime(order.createdAt)} · <OrderStatus status={order.status} />
      </AdminPageHeader>

      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}

      <div className="cart-layout">
        <div className="order-main">
          <section>
            <h2 className="checkout-block__title">Customer</h2>
            <dl className="details">
              <div><dt className="eyebrow">Name</dt><dd><Link className="table__link" to={`/admin/users/${order.customer.id}`}>{order.customer.fullName}</Link></dd></div>
              <div><dt className="eyebrow">Email</dt><dd>{order.customer.email}</dd></div>
              <div><dt className="eyebrow">Phone</dt><dd>{order.customer.phone || '—'}</dd></div>
            </dl>
          </section>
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
          <StatusChanger order={order} onChanged={changed} />
        </OrderSummary>
      </div>
    </div>
  );
}