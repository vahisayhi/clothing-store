import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import useAsync from '../../hooks/useAsync.js';
import { deleteReview, getMyReview, getReviews, getReviewSummary } from '../../services/review.service.js';
import { REVIEW_PAGE_SIZE, eligibilityMessage, formatDate } from '../../utils/reviews.js';
import ConfirmAction from '../admin/ConfirmAction.jsx';
import Pagination from '../catalog/Pagination.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import LoadingState from '../ui/LoadingState.jsx';
import ReviewForm from './ReviewForm.jsx';
import ReviewSummary from './ReviewSummary.jsx';
import { Stars } from './Stars.jsx';

function ReviewCard({ review, own }) {
  return (
    <li className="review">
      <div className="review__head">
        <Stars value={review.rating} />
        <strong>{review.displayName}</strong>
        {review.isVerified && <span className="tag">Verified purchase</span>}
        {own && <span className="tag tag--off">Your review</span>}
        <time className="review__date" dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
      </div>
      <p className="review__comment">{review.comment}</p>
    </li>
  );
}

export default function ReviewsSection({ slug }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const isCustomer = status === 'authenticated' && user.role === 'CUSTOMER';
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [editing, setEditing] = useState(false);
  const [flash, setFlash] = useState('');

  const summary = useAsync((signal) => getReviewSummary(slug, signal), [slug, version]);
  const list = useAsync((signal) => getReviews(slug, { page, limit: REVIEW_PAGE_SIZE, sort }, signal), [slug, page, sort, version]);
  const mine = useAsync((signal) => (isCustomer ? getMyReview(slug, signal) : Promise.resolve(null)), [slug, isCustomer, user?.id, version]);

  const meta = list.data?.meta;
  const reviews = list.data?.data ?? [];
  const own = mine.data?.review ?? null;

  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const refresh = (message = '') => {
    setEditing(false);
    setFlash(message);
    setVersion((v) => v + 1);
  };

  let yours = null;
  if (status === 'guest') {
    yours = (
      <p className="review-note">
        <Link to="/login" state={{ from: location }}>Log in</Link> or <Link to="/register">create an account</Link> to review products you have bought.
      </p>
    );
  } else if (user?.role === 'ADMIN') {
    yours = <p className="review-note">Admin accounts cannot write reviews.</p>;
  } else if (isCustomer) {
    if (mine.error) yours = <ErrorState title="We could not check your review status" message={mine.error.message} onRetry={mine.reload} />;
    else if (!mine.data) yours = <LoadingState label="Checking your review…" />;
    else if (own && editing) {
      yours = <ReviewForm slug={slug} review={own} onSaved={refresh} onStale={() => refresh()} onCancel={() => setEditing(false)} />;
    } else if (own) {
      yours = (
        <div className="review review--own">
          <div className="review__head">
            <Stars value={own.rating} />
            <strong>Your review</strong>
            <time className="review__date" dateTime={own.createdAt}>{formatDate(own.createdAt)}</time>
          </div>
          <p className="review__comment">{own.comment}</p>
          {!own.isVisible && <p className="inline-notice">This review is currently hidden by the store and is not shown publicly.</p>}
          <div className="table__actions">
            <Button variant="link" onClick={() => { setFlash(''); setEditing(true); }}>Edit</Button>
            <ConfirmAction
              label="Delete"
              title="Delete your review?"
              message="Your review will be removed. You can write a new one afterwards."
              confirmLabel="Delete review"
              onConfirm={async () => {
                await deleteReview(own.id);
                refresh('Your review has been deleted.');
              }}
            />
          </div>
        </div>
      );
    } else if (mine.data.eligibility.canReview) {
      yours = <ReviewForm slug={slug} review={null} onSaved={refresh} onStale={() => refresh()} />;
    } else {
      yours = <p className="review-note">{eligibilityMessage(mine.data.eligibility.reason)}</p>;
    }
  }

  let listBody;
  if (list.error) listBody = <ErrorState title="We could not load the reviews" message={list.error.message} onRetry={list.reload} />;
  else if (!list.data) listBody = <LoadingState label="Loading reviews…" />;
  else if (meta.totalItems === 0) listBody = <EmptyState title="No reviews yet" message="Be the first to share your thoughts once your order has arrived." />;
  else {
    listBody = (
      <>
        <ul className={`review-list${list.loading ? ' is-busy' : ''}`} aria-busy={list.loading}>
          {reviews.map((review) => <ReviewCard key={review.id} review={review} own={own?.id === review.id} />)}
        </ul>
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={setPage} />}
      </>
    );
  }

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="reviews__title">Customer reviews</h2>
      {summary.error ? (
        <ErrorState title="We could not load the rating summary" message={summary.error.message} onRetry={summary.reload} />
      ) : summary.data ? (
        <ReviewSummary summary={summary.data} />
      ) : (
        <LoadingState label="Loading ratings…" />
      )}

      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}
      {yours && <div className="reviews__yours">{yours}</div>}

      <div className="reviews__toolbar">
        <h3>Reviews</h3>
        <label className="catalog__sort">
          <span className="eyebrow">Sort by</span>
          <select className="input select" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="newest">Newest</option>
            <option value="highest">Highest rating</option>
          </select>
        </label>
      </div>
      {listBody}
    </section>
  );
}