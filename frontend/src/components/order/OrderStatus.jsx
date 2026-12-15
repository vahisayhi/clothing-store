import { ORDER_STATUS_LABELS } from '../../utils/orderLabels.js';

export default function OrderStatus({ status }) {
  return <span className={`status status--${String(status).toLowerCase()}`}>{ORDER_STATUS_LABELS[status] ?? status}</span>;
}