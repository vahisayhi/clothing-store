import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { updateOrderStatus } from '../../../services/admin.service.js';
import { ORDER_STATUS_LABELS } from '../../../utils/orderLabels.js';
import Button from '../../ui/Button.jsx';
import ConfirmDialog from '../../ui/ConfirmDialog.jsx';
import TextField from '../../ui/TextField.jsx';

const ACTION_LABELS = {
  CONFIRMED: 'Confirm order',
  SHIPPING: 'Mark as shipping',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order',
};
const STALE_CODES = ['INVALID_STATUS_TRANSITION', 'ORDER_STATUS_CONFLICT', 'ORDER_NOT_FOUND'];

export default function StatusChanger({ order, onChanged }) {
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const { run, busy } = useAction();
  const next = order.allowedNextStatuses;

  if (next.length === 0) {
    return <p className="field__hint">This order is {ORDER_STATUS_LABELS[order.status].toLowerCase()} and its status can no longer change.</p>;
  }

  async function confirm() {
    const status = target;
    const result = await run(() => updateOrderStatus(order.id, status, note.trim()));
    if (result.skipped) return;
    setTarget(null);
    setNote('');
    if (result.error) {
      setError(result.error.message);
      if (STALE_CODES.includes(result.error.code)) onChanged();
      return;
    }
    setError('');
    onChanged(`Order marked as ${ORDER_STATUS_LABELS[status].toLowerCase()}.`);
  }

  const cancelling = target === 'CANCELLED';

  return (
    <div className="status-changer">
      <p className="eyebrow">Change status</p>
      {next.map((status) => (
        <Button
          key={status}
          block
          variant={status === 'CANCELLED' ? 'secondary' : 'primary'}
          disabled={busy}
          onClick={() => {
            setError('');
            setTarget(status);
          }}
        >
          {ACTION_LABELS[status]}
        </Button>
      ))}
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      <ConfirmDialog
        open={target !== null}
        title={target ? `${ACTION_LABELS[target]}?` : ''}
        message={
          cancelling
            ? `Order ${order.orderNumber} will be cancelled and its items returned to stock. This cannot be undone.`
            : `Order ${order.orderNumber} will be marked as ${target ? ORDER_STATUS_LABELS[target].toLowerCase() : ''}. The customer will see the new status.`
        }
        confirmLabel={target ? ACTION_LABELS[target] : 'Confirm'}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setTarget(null)}
      >
        <TextField label="Note (optional)" name="note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
      </ConfirmDialog>
    </div>
  );
}