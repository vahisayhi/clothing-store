import assert from 'node:assert/strict';
import test from 'node:test';
import { itemLabel, splitItems } from '../src/utils/notifications.js';
import { eligibilityMessage, percentOf, reviewChanges, validateReview } from '../src/utils/reviews.js';

test('percentOf handles empty totals and rounds', () => {
  assert.equal(percentOf(0, 0), 0);
  assert.equal(percentOf(1, 3), 33);
  assert.equal(percentOf(2, 3), 67);
  assert.equal(percentOf(5, 5), 100);
});

test('validateReview requires a rating from 1 to 5 and a comment', () => {
  assert.ok(validateReview({ rating: 0, comment: 'ok' }).rating);
  assert.ok(validateReview({ rating: 6, comment: 'ok' }).rating);
  assert.ok(validateReview({ rating: 3, comment: '   ' }).comment);
  assert.ok(validateReview({ rating: 3, comment: 'x'.repeat(1001) }).comment);
  assert.deepEqual(validateReview({ rating: 5, comment: 'Lovely fabric' }), {});
  assert.deepEqual(validateReview({ rating: 1, comment: 'x'.repeat(1000) }), {});
});

test('reviewChanges sends only what changed', () => {
  const review = { rating: 4, comment: 'Nice' };
  assert.deepEqual(reviewChanges(review, { rating: 4, comment: ' Nice ' }), {});
  assert.deepEqual(reviewChanges(review, { rating: 5, comment: 'Nice' }), { rating: 5 });
  assert.deepEqual(reviewChanges(review, { rating: 4, comment: 'Better' }), { comment: 'Better' });
  assert.deepEqual(reviewChanges(review, { rating: 2, comment: 'Worse' }), { rating: 2, comment: 'Worse' });
});

test('eligibility messages explain why a review is not possible', () => {
  assert.match(eligibilityMessage('NOT_PURCHASED'), /delivered/);
  assert.match(eligibilityMessage('AWAITING_DELIVERY'), /on its way/);
  assert.ok(eligibilityMessage('SOMETHING_ELSE').length > 0);
});

test('splitItems keeps the first items and counts the rest', () => {
  const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(splitItems(items, 2), { shown: [{ id: 1 }, { id: 2 }], hiddenCount: 1 });
  assert.deepEqual(splitItems(items, 5), { shown: items, hiddenCount: 0 });
  assert.deepEqual(splitItems([], 2), { shown: [], hiddenCount: 0 });
});

test('itemLabel joins product, color and size', () => {
  assert.equal(itemLabel({ productName: 'Essential Cotton Tee', colorName: 'Black', size: 'M' }), 'Essential Cotton Tee · Black · M');
});