import { useState } from 'react';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import AdminPanel from '../../components/admin/AdminPanel.jsx';
import CategoryForm from '../../components/admin/categories/CategoryForm.jsx';
import ConfirmAction from '../../components/admin/ConfirmAction.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import ProductThumb from '../../components/outfit/ProductThumb.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { deleteCategory, getAdminCategories } from '../../services/admin.service.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';

export default function AdminCategoriesPage() {
  usePageTitle('Admin · Categories');
  const { data, error, reload } = useAsync((signal) => getAdminCategories(signal), []);
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState('');

  const saved = (message) => {
    setEditing(null);
    setFlash(message);
    reload();
  };

  const columns = [
    { key: 'image', label: '', render: (c) => <span className="admin-thumb"><ProductThumb url={c.imageUrl} alt="" name={c.name} /></span> },
    {
      key: 'name',
      label: 'Category',
      render: (c) => (
        <>
          <strong>{c.name}</strong>
          <span className="table__sub">{c.slug}</span>
        </>
      ),
    },
    { key: 'slot', label: 'Outfit slot', render: (c) => SLOT_LABELS[c.outfitSlot] ?? c.outfitSlot },
    { key: 'products', label: 'Products', render: (c) => `${c.activeProductCount} active of ${c.productCount}` },
    { key: 'description', label: 'Description', render: (c) => c.description || '—' },
    {
      key: 'actions',
      label: '',
      render: (c) => (
        <div className="table__actions">
          <Button variant="link" onClick={() => { setFlash(''); setEditing(c); }}>Edit</Button>
          <ConfirmAction
            label="Delete"
            title="Delete this category?"
            message={`“${c.name}” will be removed. A category that still has products (active or not) cannot be deleted.`}
            confirmLabel="Delete category"
            onConfirm={async () => {
              await deleteCategory(c.id);
              setEditing((current) => (current && current !== 'new' && current.id === c.id ? null : current));
              setFlash(`“${c.name}” deleted.`);
              reload();
            }}
          />
        </div>
      ),
    },
  ];

  let body;
  if (error) body = <ErrorState title="We could not load the categories" message={error.message} onRetry={reload} />;
  else if (!data) body = <LoadingState label="Loading categories…" />;
  else if (data.length === 0) body = <EmptyState title="No categories yet" message="Create the first category." />;
  else body = <DataTable caption="Categories" columns={columns} rows={data} />;

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Catalog" title="Categories" actions={<Button onClick={() => { setFlash(''); setEditing('new'); }}>New category</Button>}>
        {data ? `${data.length} categor${data.length === 1 ? 'y' : 'ies'}` : 'Group your products.'}
      </AdminPageHeader>
      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}
      {editing && (
        <AdminPanel title={editing === 'new' ? 'New category' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <CategoryForm key={editing === 'new' ? 'new' : editing.id} category={editing === 'new' ? null : editing} onSaved={saved} />
        </AdminPanel>
      )}
      {body}
    </div>
  );
}