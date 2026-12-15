import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import ConfirmAction from '../../components/admin/ConfirmAction.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import StateTag from '../../components/admin/StateTag.jsx';
import Pagination from '../../components/catalog/Pagination.jsx';
import SearchForm from '../../components/catalog/SearchForm.jsx';
import { Stars } from '../../components/reviews/Stars.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import SelectField from '../../components/ui/SelectField.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { deleteAdminReview, getAdminReviews, setReviewVisibility } from '../../services/review.service.js';
import { formatDateTime } from '../../utils/date.js';

const PAGE_SIZE = 10;
const VISIBILITY = [{ value: 'visible', label: 'Visible' }, { value: 'hidden', label: 'Hidden' }];
const RATINGS = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? '' : 's'}` }));

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function AdminReviewsPage() {
  usePageTitle('Admin · Reviews');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const search = params.get('search')?.trim().slice(0, 100) || '';
  const visibility = ['visible', 'hidden'].includes(params.get('visibility')) ? params.get('visibility') : '';
  const rating = ['1', '2', '3', '4', '5'].includes(params.get('rating')) ? params.get('rating') : '';

  const query = { page, limit: PAGE_SIZE, ...(search && { search }), ...(visibility && { visibility }), ...(rating && { rating }) };
  const reviews = useAsync((signal) => getAdminReviews(query, signal), [JSON.stringify(query)]);

  const meta = reviews.data?.meta;
  const rows = reviews.data?.data ?? [];
  const hasFilters = Boolean(search || visibility || rating);

  function update(changes) {
    const { page: nextPage, ...rest } = changes;
    const next = { search, visibility, rating, ...rest };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) if (value) sp.set(key, value);
    if (nextPage > 1) sp.set('page', String(nextPage));
    setParams(sp);
  }

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) update({ page: meta.totalPages });
  }, [meta, page]);

  const columns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => <Link className="table__link" to={`/admin/products/${r.product.id}`}>{r.product.name}</Link>,
    },
    { key: 'customer', label: 'Reviewer', render: (r) => r.customer.displayName },
    { key: 'rating', label: 'Rating', render: (r) => <Stars value={r.rating} /> },
    { key: 'comment', label: 'Comment', render: (r) => <span className="review-cell">{r.comment}</span> },
    { key: 'date', label: 'Date', render: (r) => formatDateTime(r.createdAt) },
    { key: 'status', label: 'Status', render: (r) => <StateTag active={r.isVisible} onLabel="Visible" offLabel="Hidden" /> },
    {
      key: 'actions',
      label: '',
      render: (r) => (
        <div className="table__actions">
          <ConfirmAction
            label={r.isVisible ? 'Hide' : 'Restore'}
            title={r.isVisible ? 'Hide this review?' : 'Restore this review?'}
            message={
              r.isVisible
                ? 'It will no longer appear on the product page or count towards its rating.'
                : 'It will appear on the product page again and count towards its rating.'
            }
            confirmLabel={r.isVisible ? 'Hide review' : 'Restore review'}
            onConfirm={async () => {
              await setReviewVisibility(r.id, !r.isVisible);
              reviews.reload();
            }}
          />
          <ConfirmAction
            label="Delete"
            title="Delete this review?"
            message="The review is permanently removed. This cannot be undone."
            confirmLabel="Delete review"
            onConfirm={async () => {
              await deleteAdminReview(r.id);
              reviews.reload();
            }}
          />
        </div>
      ),
    },
  ];

  let body;
  if (reviews.error) body = <ErrorState title="We could not load the reviews" message={reviews.error.message} onRetry={reviews.reload} />;
  else if (!reviews.data) body = <LoadingState label="Loading reviews…" />;
  else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title={hasFilters ? 'No reviews match' : 'No reviews yet'}
        message={hasFilters ? 'Try a different search or clear the filters.' : 'Reviews appear here once customers write them.'}
        action={hasFilters ? <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button> : null}
      />
    );
  } else if (rows.length === 0) body = <LoadingState label="Loading…" />;
  else {
    body = (
      <>
        <DataTable caption="Reviews" columns={columns} rows={rows} busy={reviews.loading} />
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(next) => update({ page: next })} />}
      </>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Community" title="Reviews">
        {meta ? `${meta.totalItems} review${meta.totalItems === 1 ? '' : 's'}` : 'Moderate customer reviews.'}
      </AdminPageHeader>
      <div className="admin-filters">
        <SearchForm value={search} placeholder="Comment, product or customer" onSubmit={(text) => update({ search: text })} />
        <SelectField label="Status" name="visibility" value={visibility} onChange={(event) => update({ visibility: event.target.value })} options={VISIBILITY} placeholder="Any status" />
        <SelectField label="Rating" name="rating" value={rating} onChange={(event) => update({ rating: event.target.value })} options={RATINGS} placeholder="Any rating" />
      </div>
      {body}
    </div>
  );
}