import { useRef, useState } from 'react';
import { deleteSavedOutfit } from '../../services/savedOutfit.service.js';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';

export default function DeleteSavedOutfitButton({ outfit, onDeleted }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function confirm() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await deleteSavedOutfit(outfit.id);
      setOpen(false);
      onDeleted();
    } catch (failure) {
      setOpen(false);
      if (failure.code === 'SAVED_OUTFIT_NOT_FOUND') onDeleted();
      else setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="outfit-action">
      <Button
        variant="link"
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        Delete
      </Button>
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      <ConfirmDialog
        open={open}
        title="Delete this saved outfit?"
        message={`“${outfit.name}” will be removed from your saved outfits. The products themselves are not affected.`}
        confirmLabel="Delete outfit"
        cancelLabel="Keep outfit"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}