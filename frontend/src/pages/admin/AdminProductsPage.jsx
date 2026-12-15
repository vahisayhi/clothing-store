import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import ConfirmAction from '../../components/admin/ConfirmAction.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import StateTag from '../../components/admin/StateTag.jsx';
import Pagination from '../../components/catalog/Pagination.jsx';
import SearchForm from '../../components/catalog/SearchForm.jsx';
import ProductThumb from '../../components/outfit/ProductThumb.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import SelectField from '../../components/ui/SelectField.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { deleteProduct, getAdminCategories, getAdminProducts } from '../../services/admin.service.js';
import { formatPrice } from '../../utils/format.js';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function AdminProductsPage() {
  usePageTitle('Admin · Products');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const search = params.get('search')?.trim().slice(0, 100) || '';
  const categoryId = /^\d{1,10}$/.test(params.get('categoryId') ?? '') ? params.get('categoryId') : '';
  const isActive = ['true', 'false'].includes(params.get('isActive')) ? params.get('isActive') : '';

  const query = { page, limit: PAGE_SIZE, ...(search && { search }), ...(categoryId && { categoryId }), ...(isActive && { isActive }) };
  const products = useAsync((signal) => getAdminProducts(query, signal), [JSON.stringify(query)]);
  const categories = useAsync((signal) => getAdminCategories(signal), []);

  const meta = products.data?.meta;
  const rows = products.data?.data ?? [];
  const hasFilters = Boolean(search || categoryId || isActive);

  function update(changes) {
    const { page: nextPage, ...rest } = changes;
    const next = { search, categoryId, isActive, ...rest };
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) if (value) sp.set(key, value);
    if (nextPage > 1) sp.set('page', String(nextPage));
    setParams(sp);
  }

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) update({ page: meta.totalPages });
  }, [meta, page]);

  const columns = [
    { key: 'image', label: '', render: (p) => <span className="admin-thumb"><ProductThumb url={p.image?.url} alt="" name={p.name} /></span> },
    {
      key: 'name',
      label: 'Product',
      render: (p) => (
        <>
          <Link className="table__link" to={`/admin/products/${p.id}`}>{p.name}</Link>
          <span className="table__sub">{p.slug}</span>
        </>
      ),
    },
    { key: 'category', label: 'Category', render: (p) => p.category.name },
    { key: 'price', label: 'Price', className: 'num', render: (p) => formatPrice(p.basePrice) },
    { key: 'variants', label: 'Variants', render: (p) => `${p.activeVariantCount} active of ${p.variantCount} · ${p.totalStock} in stock` },
    {
      key: 'status',
      label: 'Status',
      render: (p) => (
        <>
          <StateTag active={p.isActive} />
          {p.isFeatured && <span className="tag">Featured</span>}
        </>
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (p) => (
        <div className="table__actions">
          <ButtonLink to={`/admin/products/${p.id}`} variant="link">Edit</ButtonLink>
          <ConfirmAction
            label="Delete"
            title="Delete this product?"
            message={`“${p.name}” and its variants and images will be removed. Products that appear in orders or saved outfits cannot be deleted; deactivate them instead.`}
            confirmLabel="Delete product"
            onConfirm={async () => {
              await deleteProduct(p.id);
              products.reload();
            }}
          />
        </div>
      ),
    },
  ];

  let body;
  if (products.error) {
    body = <ErrorState title="We could not load the products" message={products.error.message} onRetry={products.reload} />;
  } else if (!products.data) {
    body = <LoadingState label="Loading products…" />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title={hasFilters ? 'No products match' : 'No products yet'}
        message={hasFilters ? 'Try a different search or clear the filters.' : 'Create the first product to get started.'}
        action={hasFilters ? <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button> : <ButtonLink to="/admin/products/new">New product</ButtonLink>}
      />
    );
  } else if (rows.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = (
      <>
        <DataTable caption="Products" columns={columns} rows={rows} busy={products.loading} />
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(next) => update({ page: next })} />}
      </>
    );
  }

  const categoryOptions = (categories.data ?? []).map((category) => ({ value: String(category.id), label: category.name }));

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Catalog" title="Products" actions={<ButtonLink to="/admin/products/new">New product</ButtonLink>}>
        {meta ? `${meta.totalItems} product${meta.totalItems === 1 ? '' : 's'}` : 'Manage the products in your store.'}
      </AdminPageHeader>

      <div className="admin-filters">
        <SearchForm value={search} placeholder="Search by name or slug" onSubmit={(text) => update({ search: text })} />
        <SelectField label="Category" name="categoryId" value={categoryId} onChange={(event) => update({ categoryId: event.target.value })} options={categoryOptions} placeholder="All categories" />
        <SelectField label="Status" name="isActive" value={isActive} onChange={(event) => update({ isActive: event.target.value })} options={STATUS_OPTIONS} placeholder="Any status" />
      </div>

      {body}
    </div>
  );
}