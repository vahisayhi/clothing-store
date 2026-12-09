import { formatPrice } from '../../utils/format.js';
import SummaryLine from '../cart/SummaryLine.jsx';

export default function OrderItemList({ items }) {
  return (
    <ul className="summary-lines">
      {items.map((item) => (
        <SummaryLine
          key={item.id}
          imageUrl={item.imageUrl}
          name={item.productName}
          to={item.productSlug ? `/products/${item.productSlug}` : null}
          details={`${item.colorName} · Size ${item.size} · ${formatPrice(item.unitPrice)} each`}
          quantity={item.quantity}
          total={item.subtotal}
        />
      ))}
    </ul>
  );
}