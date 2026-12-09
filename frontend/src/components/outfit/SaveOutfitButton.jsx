import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createSavedOutfit } from '../../services/savedOutfit.service.js';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import TextField from '../ui/TextField.jsx';

export default function SaveOutfitButton({ criteria, outfit }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('My Aicolate outfit');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function confirm() {
    if (lock.current) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please give the outfit a name.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const saved = await createSavedOutfit({
        name: trimmed,
        budget: criteria.budget,
        ...(criteria.styleId !== undefined && { styleId: criteria.styleId }),
        ...(criteria.occasion && { occasion: criteria.occasion }),
        items: outfit.items.map((item) => ({ productId: item.product.id, variantId: item.variant.id })),
      });
      setSavedId(saved.id);
      setOpen(false);
    } catch (failure) {
      setOpen(false);
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="outfit-action">
      <Button
        variant="secondary"
        disabled={savedId !== null}
        onClick={() => {
          setError('');
          setNameError('');
          setOpen(true);
        }}
      >
        {savedId ? 'Saved' : 'Save outfit'}
      </Button>
      {savedId && (
        <p className="inline-notice inline-notice--success" role="status">
          Outfit saved.<Link to={`/saved-outfits/${savedId}`}>View saved outfit</Link>
        </p>
      )}
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      <ConfirmDialog
        open={open}
        title="Save this outfit"
        message="It will appear in your saved outfits. Prices and availability there are always shown as they are today."
        confirmLabel="Save outfit"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      >
        <TextField label="Outfit name" name="name" maxLength={100} value={name} error={nameError} onChange={(event) => { setName(event.target.value); setNameError(''); }} />
      </ConfirmDialog>
    </div>
  );
}