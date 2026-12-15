import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import Button from '../ui/Button.jsx';

function describe(failure, lines) {
  const field = Array.isArray(failure.details) ? failure.details[0]?.field : null;
  const match = typeof field === 'string' ? field.match(/^items\.(\d+)\./) : null;
  const name = match ? lines[Number(match[1])]?.name : null;
  return name ? `${name}: ${failure.message} Nothing was added to your cart.` : `${failure.message} Nothing was added to your cart.`;
}

export default function OutfitCartButton({ lines, disabled = false }) {
  const { addItems, status } = useCart();
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const lock = useRef(false);

  async function onAdd() {
    if (lock.current || added) return;
    lock.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await addItems(lines.map((line) => ({ variantId: line.variantId, quantity: 1 })));
      setAdded(true);
      setFeedback({ tone: 'success', text: `Added ${lines.length} pieces to your cart.` });
    } catch (failure) {
      setFeedback({ tone: 'error', text: describe(failure, lines) });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="outfit-action">
      <Button loading={busy} disabled={disabled || added || status === 'loading'} onClick={onAdd}>
        {added ? 'Added to cart' : 'Add outfit to cart'}
      </Button>
      {feedback && (
        <p className={`inline-notice inline-notice--${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>
          {feedback.text}
          {feedback.tone === 'success' && <Link to="/cart">View cart</Link>}
        </p>
      )}
    </div>
  );
}