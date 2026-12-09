import { useState } from 'react';
import useAction from '../../hooks/useAction.js';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';

export default function ConfirmAction({ label, title, message, confirmLabel = 'Confirm', variant = 'link', size, disabled, onConfirm }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const { run, busy } = useAction();

  async function confirm() {
    const result = await run(onConfirm);
    if (result.skipped) return;
    setOpen(false);
    if (result.error) setError(result.error.message);
  }

  return (
    <div className="confirm-action">
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        {label}
      </Button>
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      <ConfirmDialog open={open} title={title} message={message} confirmLabel={confirmLabel} busy={busy} onConfirm={confirm} onCancel={() => setOpen(false)} />
    </div>
  );
}