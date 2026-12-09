import { useNavigate, useParams } from 'react-router-dom';
import OutfitCartButton from '../components/outfit/OutfitCartButton.jsx';
import DeleteSavedOutfitButton from '../components/saved-outfit/DeleteSavedOutfitButton.jsx';
import SavedOutfitItem from '../components/saved-outfit/SavedOutfitItem.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getSavedOutfit } from '../services/savedOutfit.service.js';
import { formatDateTime } from '../utils/date.js';
import { isNotFound } from '../utils/errors.js';
import { formatPrice } from '../utils/format.js';
import { OCCASION_LABELS } from '../utils/labels.js';

export default function SavedOutfitDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const valid = /^\d{1,10}$/.test(id);
  const { data: outfit, error, reload } = useAsync((signal) => (valid ? getSavedOutfit(id, signal) : Promise.resolve(null)), [id]);
  usePageTitle(outfit?.name ?? 'Saved outfit');

  if (!valid || (error && isNotFound(error))) {
    return (
      <StatusPage code="404" title="Outfit not found" message="We could not find this saved outfit on your account.">
        <ButtonLink to="/saved-outfits">Back to saved outfits</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState fullPage title="We could not load this outfit" message={error.message} onRetry={reload} />;
  if (!outfit || String(outfit.id) !== id) return <LoadingState fullPage label="Loading your outfit…" />;

  const tags = [outfit.style?.name, OCCASION_LABELS[outfit.occasion]].filter(Boolean).join(' · ');
  const lines = outfit.items.filter((item) => item.variant).map((item) => ({ variantId: item.variant.id, name: item.product.name }));

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Saved outfits', to: '/saved-outfits' }, { label: outfit.name }]} />

      <header className="order-head">
        {tags && <p className="eyebrow">{tags}</p>}
        <h1 className="order-head__title">{outfit.name}</h1>
        <p className="order-head__meta"><span>Saved {formatDateTime(outfit.createdAt)}</span></p>
      </header>

      {outfit.hasIssues && (
        <p className="inline-notice inline-notice--error" role="status">Some pieces in this outfit are currently unavailable.</p>
      )}

      <div className="cart-layout">
        <div>
          <h2 className="checkout-block__title">Pieces ({outfit.itemCount})</h2>
          <ul className="outfit-items outfit-items--detail">
            {outfit.items.map((item) => <SavedOutfitItem key={`${item.slot}-${item.product.id}`} item={item} />)}
          </ul>
        </div>

        <aside className="cart-summary" aria-label="Outfit summary">
          <h2>Summary</h2>
          <dl className="totals">
            <div><dt>Budget</dt><dd>{formatPrice(outfit.budget)}</dd></div>
            <div className="totals__total"><dt>Total today</dt><dd>{formatPrice(outfit.totalPrice)}</dd></div>
            <div><dt>{outfit.withinBudget ? 'Remaining' : 'Over budget by'}</dt><dd>{formatPrice(Math.abs(outfit.remainingBudget))}</dd></div>
          </dl>
          <p className="cart-summary__fine">Prices and availability are shown as they are today. A saved outfit stores the chosen products, not their prices.</p>
          <div className="success-actions">
            {outfit.hasIssues ? (
              <p className="field__hint">Adding to cart is available when every piece is in stock.</p>
            ) : (
              <OutfitCartButton lines={lines} />
            )}
            <ButtonLink to="/saved-outfits" variant="secondary" block>Back to saved outfits</ButtonLink>
            <DeleteSavedOutfitButton outfit={outfit} onDeleted={() => navigate('/saved-outfits', { replace: true })} />
          </div>
        </aside>
      </div>
    </section>
  );
}