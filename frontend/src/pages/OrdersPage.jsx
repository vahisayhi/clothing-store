import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Pagination from '../components/catalog/Pagination.jsx';
import OrderListItem from '../components/order/OrderListItem.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getOrders } from '../services/order.service.js';

const PAGE_SIZE = 10;

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function OrdersPage() {
  usePageTitle('My orders');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const topRef = useRef(null);
  const { data, error, loading, reload } = useAsync((signal) => getOrders({ page, limit: PAGE_SIZE }, signal), [page]);

  const meta = data?.meta;
  const orders = data?.data ?? [];

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) {
      setParams(meta.totalPages > 1 ? { page: String(meta.totalPages) } : {}, { replace: true });
    }
  }, [meta, page, setParams]);

  const goTo = (next) => {
    setParams(next > 1 ? { page: String(next) } : {});
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  let body;
  if (error) {
    body = <ErrorState title="We could not load your orders" message={error.message} onRetry={reload} />;
  } else if (!data) {
    body = <LoadingState label="Loading your orders…" />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title="No orders yet"
        message="When you place an order it will appear here."
        action={<ButtonLink to="/products">Start shopping</ButtonLink>}
      />
    );
  } else if (orders.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = (
      <>
        <ul className={`order-list${loading ? ' is-busy' : ''}`} aria-busy={loading}>
          {orders.map((order) => <OrderListItem key={order.id} order={order} />)}
        </ul>
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={goTo} />}
      </>
    );
  }

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Orders' }]} />
      <div ref={topRef} className="scroll-anchor">
        <SectionHeading as="h1" eyebrow="Your account" title="My" outline="orders" />
      </div>
      {meta && meta.totalItems > 0 && (
        <p className="account-count" aria-live="polite">
          {meta.totalItems} {meta.totalItems === 1 ? 'order' : 'orders'}
        </p>
      )}
      {body}
    </section>
  );
}