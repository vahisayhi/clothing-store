import { formatDateTime } from '../../utils/date.js';
import { PAYMENT_LABELS } from '../../utils/orderLabels.js';
import OrderTotals from '../cart/OrderTotals.jsx';
import OrderStatus from './OrderStatus.jsx';

export default function OrderSummary({ order, children }) {
  return (
    <aside className="cart-summary" aria-label="Order details">
      <h2>Order details</h2>
      <dl className="details">
        <div><dt className="eyebrow">Status</dt><dd><OrderStatus status={order.status} /></dd></div>
        <div><dt className="eyebrow">Placed</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
        <div><dt className="eyebrow">Payment</dt><dd>{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</dd></div>
        <div><dt className="eyebrow">Receiver</dt><dd>{order.receiverName}</dd></div>
        <div><dt className="eyebrow">Phone</dt><dd>{order.receiverPhone}</dd></div>
        <div><dt className="eyebrow">Address</dt><dd>{order.shippingAddress}</dd></div>
        {order.note && <div><dt className="eyebrow">Note</dt><dd>{order.note}</dd></div>}
      </dl>
      <OrderTotals subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.totalAmount} />
      <div className="success-actions">{children}</div>
    </aside>
  );
}