export const REVIEW_PAGE_SIZE = 5;
export const MAX_COMMENT = 1000;

export const percentOf = (count, total) => (total > 0 ? Math.round((count / total) * 100) : 0);

export function validateReview(form) {
  const errors = {};
  if (!Number.isInteger(form.rating) || form.rating < 1 || form.rating > 5) errors.rating = 'Please choose a rating from 1 to 5 stars.';
  const length = form.comment.trim().length;
  if (length === 0) errors.comment = 'Please write a comment.';
  else if (length > MAX_COMMENT) errors.comment = `Comment must be at most ${MAX_COMMENT} characters.`;
  return errors;
}

export function reviewChanges(review, form) {
  const changes = {};
  if (form.rating !== review.rating) changes.rating = form.rating;
  const comment = form.comment.trim();
  if (comment !== review.comment) changes.comment = comment;
  return changes;
}

const MESSAGES = {
  NOT_PURCHASED: 'You can review this product after an order containing it has been delivered.',
  AWAITING_DELIVERY: 'Your order is on its way. You can review this product once it has been delivered.',
};

export const eligibilityMessage = (reason) => MESSAGES[reason] ?? 'You cannot review this product right now.';

const formatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
export const formatDate = (value) => formatter.format(new Date(value));