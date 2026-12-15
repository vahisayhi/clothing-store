import { Link } from 'react-router-dom';
import { formatDateTime } from '../../../utils/date.js';
import { formatPrice } from '../../../utils/format.js';
import { itemLabel, splitItems } from '../../../utils/notifications.js';
import OrderStatus from '../../order/OrderStatus.jsx';
import Button from '../../ui/Button.jsx';

export default function NotificationItem({ notification: n, compact = false, onOpen, onMarkRead, busy = false }) {
  const { shown, hiddenCount } = splitItems(n.items, compact ? 2 : n.items.length);

  return (
    <li className={`notice-item${n.isRead ? '' : ' is-unread'}`}>
      <Link to={`/admin/orders/${n.order.id}`} className="notice-item__link" onClick={() => onOpen(n)}>
        <span className="notice-item__head">
          <strong>{n.order.orderNumber}</strong>
          {!n.isRead && <span className="notice-item__dot" aria-label="Unread" />}
          <time dateTime={n.createdAt}>{formatDateTime(n.createdAt)}</time>
        </span>
        <span className="notice-item__meta">
          <OrderStatus status={n.order.status} />
          <span>{formatPrice(n.order.totalAmount)}</span>
        </span>
        <ul className="notice-item__lines">
          {shown.map((item) => (
            <li key={item.variantId}>
              <span>{itemLabel(item)}</span>
              <span>
                ×{item.quantity} · stock after order: <strong>{item.stockAfter}</strong>
                {item.isLowStock && <span className="tag notice-item__low">Low stock</span>}
              </span>
            </li>
          ))}
          {hiddenCount > 0 && <li className="notice-item__more">+{hiddenCount} more</li>}
        </ul>
      </Link>
      {!compact && !n.isRead && <Button variant="link" disabled={busy} onClick={() => onMarkRead(n)}>Mark as read</Button>}
    </li>
  );
}