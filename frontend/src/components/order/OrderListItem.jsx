import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime } from '../../utils/date.js';
import { formatPrice } from '../../utils/format.js';
import { ButtonLink } from '../ui/Button.jsx';
import OrderStatus from './OrderStatus.jsx';

function Thumb({ url }) {
  const [broken, setBroken] = useState(false);
  return (
    <li className="order-row__thumb">
      {url && !broken && <img src={url} alt="" width="120" height="160" loading="lazy" onError={() => setBroken(true)} />}
    </li>
  );
}

export default function OrderListItem({ order }) {
  const previewUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const names = order.items.map((item) => item.productName).join(', ');
  const hasMore = order.itemCount > previewUnits;
  const detailUrl = `/orders/${order.id}`;

  return (
    <li className="order-row">
      <div className="order-row__head">
        <div>
          <p className="eyebrow">Order</p>
          <h3 className="order-row__number"><Link to={detailUrl}>{order.orderNumber}</Link></h3>
        </div>
        <OrderStatus status={order.status} />
      </div>

      <p className="order-row__meta">
        {formatDateTime(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
      </p>

      <div className="order-row__preview">
        <ul className="order-row__thumbs">
          {order.items.map((item, index) => <Thumb key={index} url={item.imageUrl} />)}
        </ul>
        <p className="order-row__names">{names}{hasMore ? ' and more' : ''}</p>
      </div>

      <div className="order-row__foot">
        <p className="order-row__total">{formatPrice(order.totalAmount)}</p>
        <ButtonLink to={detailUrl} variant="secondary" size="sm">View details</ButtonLink>
      </div>
    </li>
  );
}