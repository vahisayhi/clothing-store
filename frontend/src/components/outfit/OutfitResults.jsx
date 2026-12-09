import { OCCASION_LABELS } from '../../utils/labels.js';
import { formatPrice } from '../../utils/format.js';
import { AUDIENCE_CHOICES, SEASON_CHOICES } from '../../utils/outfitLabels.js';
import { outfitKey } from '../../utils/outfitUtils.js';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import OutfitCard from './OutfitCard.jsx';
import ProductSuggestions from './ProductSuggestions.jsx';

const labelOf = (choices, value) => choices.find((choice) => choice.value === value)?.label;

export default function OutfitResults({ result, refreshing, notice, onRefresh, onUpdate, onUseBudget }) {
  const { data, criteria } = result;
  const isOutfit = data.need === 'OUTFIT';
  const entries = isOutfit ? data.outfits : data.products;

  const summary = [
    formatPrice(data.budget),
    data.filters.style,
    OCCASION_LABELS[data.filters.occasion],
    labelOf(SEASON_CHOICES, data.filters.season),
    labelOf(AUDIENCE_CHOICES, data.filters.audience),
  ].filter(Boolean);

  if (entries.length === 0) {
    return (
      <EmptyState
        title={data.reason === 'BUDGET_TOO_LOW' ? 'Your budget is a little too low' : 'No matches found'}
        message={data.message ?? 'Try adjusting your criteria.'}
        action={
          data.suggestedMinimumBudget ? (
            <Button variant="secondary" onClick={() => onUseBudget(data.suggestedMinimumBudget)}>
              Set budget to {formatPrice(data.suggestedMinimumBudget)}
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <div className="results">
      <div className="results__head">
        <div>
          <p className="results__count" aria-live="polite">
            {entries.length} {isOutfit ? (entries.length === 1 ? 'outfit' : 'outfits') : entries.length === 1 ? 'piece' : 'pieces'}
          </p>
          <p className="results__summary">{summary.join(' · ')}</p>
        </div>
        <Button variant="secondary" size="sm" loading={refreshing} onClick={onRefresh}>
          {isOutfit ? 'Show different outfits' : 'Show different pieces'}
        </Button>
      </div>

      {notice && <p className="inline-notice" role="status">{notice}</p>}

      {isOutfit ? (
        <div className={`results__list${refreshing ? ' is-busy' : ''}`}>
          {entries.map((outfit, index) => (
            <OutfitCard key={outfitKey(outfit)} outfit={outfit} criteria={criteria} onUpdate={(next) => onUpdate(index, next)} />
          ))}
        </div>
      ) : (
        <div className={refreshing ? 'is-busy' : undefined}>
          <ProductSuggestions products={entries} />
        </div>
      )}
    </div>
  );
}