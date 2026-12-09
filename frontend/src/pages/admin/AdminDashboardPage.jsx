import { Link } from 'react-router-dom';
import DataTable from '../../components/admin/DataTable.jsx';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import OrderStatus from '../../components/order/OrderStatus.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getDashboard } from '../../services/admin.service.js';
import { formatDateTime } from '../../utils/date.js';
import { formatPrice } from '../../utils/format.js';
import { ORDER_STATUS_LABELS } from '../../utils/orderLabels.js';

const SHORTCUTS = [
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/styles', label: 'Styles' },
];

function Stat({ label, value, note }) {
  return (
    <div className="stat">
      <p className="eyebrow">{label}</p>
      <p className="stat__value">{value}</p>
      {note && <p className="stat__note">{note}</p>}
    </div>
  );
}

export default function AdminDashboardPage() {
  usePageTitle('Admin · Dashboard');
  const { data, error, reload } = useAsync((signal) => getDashboard(signal), []);

  if (error) return <ErrorState title="We could not load the dashboard" message={error.message} onRetry={reload} />;
  if (!data) return <LoadingState label="Loading the dashboard…" />;

  const { users, products, orders, recentOrders, lowStock } = data;

  const recentColumns = [
    { key: 'number', label: 'Order', render: (o) => <Link className="table__link" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link> },
    { key: 'customer', label: 'Customer', render: (o) => o.customer.fullName },
    { key: 'date', label: 'Placed', render: (o) => formatDateTime(o.createdAt) },
    { key: 'status', label: 'Status', render: (o) => <OrderStatus status={o.status} /> },
    { key: 'total', label: 'Total', className: 'num', render: (o) => formatPrice(o.totalAmount) },
  ];

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Overview" title="Dashboard">
        A live summary of your store, straight from the database.
      </AdminPageHeader>

      <div className="stats">
        <Stat label="Revenue" value={formatPrice(orders.revenue)} note="Delivered orders" />
        <Stat label="Open orders" value={formatPrice(orders.openOrdersValue)} note="Pending, confirmed and shipping" />
        <Stat label="Orders" value={orders.total} note="All time" />
        <Stat label="Products" value={products.active} note={`${products.total} in total, ${products.inactive} inactive`} />
        <Stat label="Customers" value={users.customers} note={`${users.admins} admin${users.admins === 1 ? '' : 's'} · ${users.inactive} inactive`} />
      </div>

      <nav className="shortcuts" aria-label="Admin sections">
        {SHORTCUTS.map((item) => <Link key={item.to} to={item.to} className="shortcut">{item.label}</Link>)}
      </nav>

      <section className="admin-section">
        <h2>Orders by status</h2>
        <ul className="status-list">
          {Object.entries(orders.byStatus).map(([status, count]) => (
            <li key={status}>
              <Link to={`/admin/orders?status=${status}`}>
                <span>{ORDER_STATUS_LABELS[status] ?? status}</span>
                <strong>{count}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-section">
        <h2>Recent orders</h2>
        {recentOrders.length === 0 ? (
          <EmptyState title="No orders yet" message="Orders will appear here as customers check out." />
        ) : (
          <DataTable caption="Recent orders" columns={recentColumns} rows={recentOrders} />
        )}
      </section>

      <section className="admin-section">
        <h2>Low stock</h2>
        {lowStock.count === 0 ? (
          <p className="field__hint">Every active variant has more than {lowStock.threshold} units.</p>
        ) : (
          <>
            <p className="field__hint">
              {lowStock.count} active variant{lowStock.count === 1 ? '' : 's'} with {lowStock.threshold} units or fewer
              {lowStock.count > lowStock.items.length ? `. Showing the ${lowStock.items.length} lowest.` : '.'}
            </p>
            <ul className="stock-list">
              {lowStock.items.map((item) => (
                <li key={item.variantId}>
                  <Link to={`/admin/products/${item.product.id}`}>{item.product.name}</Link>
                  <span>{item.colorName} · {item.size} · {item.sku}</span>
                  <strong>{item.stockQuantity === 0 ? 'Sold out' : `${item.stockQuantity} left`}</strong>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}