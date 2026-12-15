import { useState } from 'react';
import useAction from '../../hooks/useAction.js';
import { getFieldErrors } from '../../services/api.js';
import { createReview, updateReview } from '../../services/review.service.js';
import { MAX_COMMENT, reviewChanges, validateReview } from '../../utils/reviews.js';
import Button from '../ui/Button.jsx';
import TextArea from '../ui/TextArea.jsx';
import { StarInput } from './Stars.jsx';

const STALE = ['REVIEW_EXISTS', 'REVIEW_NOT_ELIGIBLE', 'REVIEW_NOT_FOUND'];

export default function ReviewForm({ slug, review, onSaved, onStale, onCancel }) {
  const editing = Boolean(review);
  const [form, setForm] = useState({ rating: review?.rating ?? 0, comment: review?.comment ?? '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const { run, busy } = useAction();

  const set = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };

  async function onSubmit(event) {
    event.preventDefault();
    const found = validateReview(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = reviewChanges(review, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() =>
      editing ? updateReview(review.id, changes) : createReview(slug, { rating: form.rating, comment: form.comment.trim() }),
    );
    if (result.skipped) return;
    if (result.error) {
      const fieldErrors = getFieldErrors(result.error);
      setErrors(fieldErrors);
      setStatus({ tone: 'error', text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : result.error.message });
      if (STALE.includes(result.error.code)) onStale();
      return;
    }
    onSaved(editing ? 'Your review has been updated.' : 'Thank you! Your review has been posted.');
  }

  return (
    <form className="review-form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {status && <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      <StarInput value={form.rating} onChange={(n) => set('rating', n)} error={errors.rating} disabled={busy} />
      <TextArea
        label="Your review"
        name="comment"
        rows={4}
        maxLength={MAX_COMMENT}
        value={form.comment}
        onChange={(event) => set('comment', event.target.value)}
        error={errors.comment}
        hint={`${form.comment.trim().length} / ${MAX_COMMENT}`}
      />
      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save review' : 'Post review'}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>}
      </div>
    </form>
  );
}