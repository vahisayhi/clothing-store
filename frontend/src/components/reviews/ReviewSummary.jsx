import { percentOf } from '../../utils/reviews.js';
import { Stars } from './Stars.jsx';

export default function ReviewSummary({ summary }) {
  const { average, total, distribution } = summary;

  return (
    <div className="review-summary">
      <div className="review-summary__score">
        <p className="review-summary__average">{total ? average.toFixed(1) : '–'}</p>
        <Stars value={average} label={`Average rating ${average} out of 5`} />
        <p className="review-summary__count">{total} {total === 1 ? 'review' : 'reviews'}</p>
      </div>
      <ul className="review-summary__bars" aria-label="Rating distribution">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = distribution[star] ?? 0;
          const percent = percentOf(count, total);
          return (
            <li key={star}>
              <span>{star} ★</span>
              <span className="bar" aria-hidden="true"><span className="bar__fill" style={{ width: `${percent}%` }} /></span>
              <span className="review-summary__num">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}