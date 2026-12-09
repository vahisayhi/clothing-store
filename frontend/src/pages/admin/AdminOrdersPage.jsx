import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import Pagination from '../../components/catalog/Pagination.jsx';
import SearchForm from '../../components/catalog/SearchForm.jsx';
import OrderStatus from '../../components/order/OrderStatus.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import SelectField from '../../components/ui/SelectField.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getAdminOrders } from '../../services/admin.service.js';
import { formatDateTime } from '../../utils/date.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_STATUS_LABELS, PAYMENT_LABELS } from '../../utils/orderLabels.js';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }));

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function AdminOrdersPage() {
  usePageTitle('Admin · Orders');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const search = params.get('search')?.trim().slice(0, 100) || '';
  const status = Object.keys(ORDER_STATUS_LABELS).includes(params.get('status')) ? params.get('status') : '';

  const query = { page, limit: PAGE_SIZE, ...(search && { search }), ...(status && { status }) };
  const orders = useAsync((signal) => getAdminOrders(query, signal), [JSON.stringify(query)]);

  const meta = orders.data?.meta;
  const rows = orders.data?.data ?? [];
  const hasFilters = Boolean(search || status);

  function update(changes) {
    const { page: nextPage, ...rest } = changes;
    const next = { search, status, ...rest };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) if (value) sp.set(key, value);
    if (nextPage > 1) sp.set('page', String(nextPage));
    setParams(sp);
  }

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) update({ page: meta.totalPages });
  }, [meta, page]);

  const columns = [
    { key: 'number', label: 'Order', render: (o) => <Link className="table__link" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link> },
    {
      key: 'customer',
      label: 'Customer',
      render: (o) => (
        <>
          {o.customer.fullName}
          <span className="table__sub">{o.customer.email}</span>
        </>
      ),
    },
    { key: 'date', label: 'Placed', render: (o) => formatDateTime(o.createdAt) },
    { key: 'status', label: 'Status', render: (o) => <OrderStatus status={o.status} /> },
    { key: 'payment', label: 'Payment', render: (o) => PAYMENT_LABELS[o.paymentMethod] ?? o.paymentMethod },
    { key: 'items', label: 'Items', className: 'num', render: (o) => o.itemCount },
    { key: 'total', label: 'Total', className: 'num', render: (o) => formatPrice(o.totalAmount) },
  ];

  let body;
  if (orders.error) {
    body = <ErrorState title="We could not load the orders" message={orders.error.message} onRetry={orders.reload} />;
  } else if (!orders.data) {
    body = <LoadingState label="Loading orders…" />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title={hasFilters ? 'No orders match' : 'No orders yet'}
        message={hasFilters ? 'Try a different search or status.' : 'Orders appear here as customers check out.'}
        action={hasFilters ? <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button> : null}
      />
    );
  } else if (rows.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = (
      <>
        <DataTable caption="Orders" columns={columns} rows={rows} busy={orders.loading} />
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(next) => update({ page: next })} />}
      </>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Sales" title="Orders">
        {meta ? `${meta.totalItems} order${meta.totalItems === 1 ? '' : 's'}` : 'Review and process customer orders.'}
      </AdminPageHeader>

      <div className="admin-filters">
        <SearchForm value={search} placeholder="Order number, name, phone or email" onSubmit={(text) => update({ search: text })} />
        <SelectField label="Status" name="status" value={status} onChange={(event) => update({ status: event.target.value })} options={STATUS_OPTIONS} placeholder="Any status" />
      </div>

      {body}
    </div>
  );
}