import { Link } from 'react-router-dom';
import { formatDateTime } from '../../utils/date.js';
import { formatPrice } from '../../utils/format.js';
import { OCCASION_LABELS } from '../../utils/labels.js';
import { ButtonLink } from '../ui/Button.jsx';
import ProductThumb from '../outfit/ProductThumb.jsx';
import DeleteSavedOutfitButton from './DeleteSavedOutfitButton.jsx';

export default function SavedOutfitCard({ outfit, onDeleted }) {
  const url = `/saved-outfits/${outfit.id}`;
  const tags = [outfit.style?.name, OCCASION_LABELS[outfit.occasion]].filter(Boolean).join(' · ');

  return (
    <li className="saved-card">
      <Link to={url} className="saved-card__thumbs" aria-hidden="true" tabIndex={-1}>
        {outfit.previewImages.map((image, index) => (
          <span key={index} className="saved-card__thumb"><ProductThumb url={image?.url} alt="" name="" /></span>
        ))}
      </Link>

      <div className="saved-card__body">
        {tags && <p className="eyebrow">{tags}</p>}
        <h3 className="saved-card__name"><Link to={url}>{outfit.name}</Link></h3>
        <p className="saved-card__meta">
          Saved {formatDateTime(outfit.createdAt)} · {outfit.itemCount} {outfit.itemCount === 1 ? 'piece' : 'pieces'}
        </p>
        {outfit.hasIssues && <p className="saved-card__flag">Some pieces are currently unavailable.</p>}
      </div>

      <div className="saved-card__side">
        <p className="saved-card__total">{formatPrice(outfit.totalPrice)}</p>
        <div className="saved-card__actions">
          <ButtonLink to={url} variant="secondary" size="sm">View</ButtonLink>
          <DeleteSavedOutfitButton outfit={outfit} onDeleted={onDeleted} />
        </div>
      </div>
    </li>
  );
}