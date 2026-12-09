import { formatPrice } from '../../utils/format.js';

export default function OrderTotals({ subtotal, shippingFee, total, estimated = false }) {
  const suffix = estimated ? ' (estimated)' : '';

  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
      <div><dt>Shipping{suffix}</dt><dd>{shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}</dd></div>
      <div className="totals__total"><dt>Total{suffix}</dt><dd>{formatPrice(total)}</dd></div>
    </dl>
  );
}