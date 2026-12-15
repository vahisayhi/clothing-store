import { useRef, useState } from 'react';
import { cancelOrder } from '../../services/order.service.js';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import TextField from '../ui/TextField.jsx';

const STALE_CODES = ['ORDER_NOT_CANCELLABLE', 'ORDER_NOT_FOUND'];

export default function CancelOrderButton({ order, onCancelled, onStale }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  const close = () => {
    setOpen(false);
    setReason('');
  };

  async function confirm() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await cancelOrder(order.id, reason.trim());
      close();
      onCancelled(updated);
    } catch (failure) {
      close();
      setError(failure.message);
      if (STALE_CODES.includes(failure.code)) onStale();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        block
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        Cancel order
      </Button>
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      <ConfirmDialog
        open={open}
        title="Cancel this order?"
        message={`Order ${order.orderNumber} will be cancelled and its items returned to stock. This cannot be undone.`}
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
        busy={busy}
        onConfirm={confirm}
        onCancel={close}
      >
        <TextField label="Reason (optional)" name="reason" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
      </ConfirmDialog>
    </>
  );
}