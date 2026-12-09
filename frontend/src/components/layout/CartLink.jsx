import { NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';

export default function CartLink({ className, ...props }) {
  const { itemCount } = useCart();

  return (
    <NavLink to="/cart" className={className} {...props}>
      Cart
      {itemCount > 0 && (
        <>
          <span className="cart-count" aria-hidden="true">{itemCount}</span>
          <span className="visually-hidden"> ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
        </>
      )}
    </NavLink>
  );
}