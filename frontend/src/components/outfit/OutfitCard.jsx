import { useRef, useState } from 'react';
import { replaceOutfitItem } from '../../services/outfit.service.js';
import { formatPrice } from '../../utils/format.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';
import { filtersOf, toLines } from '../../utils/outfitUtils.js';
import OutfitCartButton from './OutfitCartButton.jsx';
import OutfitItem from './OutfitItem.jsx';
import ReplacePanel from './ReplacePanel.jsx';
import SaveOutfitButton from './SaveOutfitButton.jsx';

export default function OutfitCard({ outfit, criteria, onUpdate }) {
  const [panel, setPanel] = useState(null);
  const [loadingSlot, setLoadingSlot] = useState(null);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function openReplace(item) {
    if (lock.current) return;
    lock.current = true;
    setLoadingSlot(item.slot);
    setError('');
    try {
      const data = await replaceOutfitItem({
        budget: criteria.budget,
        items: outfit.items.map((entry) => ({ productId: entry.product.id, variantId: entry.variant.id })),
        slotToReplace: item.slot,
        ...filtersOf(criteria),
      });
      setPanel({ slot: item.slot, data });
    } catch (failure) {
      setPanel(null);
      setError(failure.message);
    } finally {
      lock.current = false;
      setLoadingSlot(null);
    }
  }

  function choose(alternative) {
    setPanel(null);
    onUpdate({ ...outfit, ...alternative.outfit });
  }

  const missing = (outfit.missingExtras ?? []).map((slot) => (SLOT_LABELS[slot] ?? slot).toLowerCase());

  return (
    <article className="outfit-card">
      <header className="outfit-card__head">
        <div>
          <p className="eyebrow">Outfit {outfit.rank}</p>
          <p className="outfit-card__total">{formatPrice(outfit.totalPrice)}</p>
        </div>
        <p className="outfit-card__budget">
          Budget {formatPrice(criteria.budget)}
          <br />
          {formatPrice(outfit.remainingBudget)} remaining
        </p>
      </header>

      <ul className="outfit-items">
        {outfit.items.map((item) => (
          <OutfitItem
            key={`${item.slot}-${item.variant.id}`}
            item={item}
            loading={loadingSlot === item.slot}
            locked={loadingSlot !== null && loadingSlot !== item.slot}
            onReplace={() => openReplace(item)}
          />
        ))}
      </ul>

      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      {panel && <ReplacePanel slot={panel.slot} data={panel.data} onChoose={choose} onClose={() => setPanel(null)} />}

      {missing.length > 0 && <p className="outfit-card__note">Not included because of your budget: {missing.join(', ')}.</p>}
      {outfit.reasons?.length > 0 && (
        <ul className="outfit-card__reasons" aria-label="Why this outfit">
          {outfit.reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      )}

      <div className="outfit-card__actions">
        <OutfitCartButton lines={toLines(outfit)} />
        <SaveOutfitButton criteria={criteria} outfit={outfit} />
      </div>
    </article>
  );
}