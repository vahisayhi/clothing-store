import { useState } from 'react';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import AdminPanel from '../../components/admin/AdminPanel.jsx';
import ConfirmAction from '../../components/admin/ConfirmAction.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import StyleForm from '../../components/admin/styles/StyleForm.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { deleteStyle, getAdminStyles } from '../../services/admin.service.js';

export default function AdminStylesPage() {
  usePageTitle('Admin · Styles');
  const { data, error, reload } = useAsync((signal) => getAdminStyles(signal), []);
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState('');

  const saved = (message) => {
    setEditing(null);
    setFlash(message);
    reload();
  };

  const columns = [
    {
      key: 'name',
      label: 'Style',
      render: (s) => (
        <>
          <strong>{s.name}</strong>
          <span className="table__sub">{s.slug}</span>
        </>
      ),
    },
    { key: 'description', label: 'Description', render: (s) => s.description || '—' },
    { key: 'products', label: 'Products', className: 'num', render: (s) => s.productCount },
    { key: 'saved', label: 'Saved outfits', className: 'num', render: (s) => s.savedOutfitCount },
    {
      key: 'actions',
      label: '',
      render: (s) => (
        <div className="table__actions">
          <Button variant="link" onClick={() => { setFlash(''); setEditing(s); }}>Edit</Button>
          <ConfirmAction
            label="Delete"
            title="Delete this style?"
            message={`“${s.name}” will be removed. A style that is still tagged on products or used by saved outfits cannot be deleted.`}
            confirmLabel="Delete style"
            onConfirm={async () => {
              await deleteStyle(s.id);
              setEditing((current) => (current && current !== 'new' && current.id === s.id ? null : current));
              setFlash(`“${s.name}” deleted.`);
              reload();
            }}
          />
        </div>
      ),
    },
  ];

  let body;
  if (error) body = <ErrorState title="We could not load the styles" message={error.message} onRetry={reload} />;
  else if (!data) body = <LoadingState label="Loading styles…" />;
  else if (data.length === 0) body = <EmptyState title="No styles yet" message="Create the first style." />;
  else body = <DataTable caption="Styles" columns={columns} rows={data} />;

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Catalog" title="Styles" actions={<Button onClick={() => { setFlash(''); setEditing('new'); }}>New style</Button>}>
        {data ? `${data.length} style${data.length === 1 ? '' : 's'}` : 'Fashion styles used for filtering and the Outfit Finder.'}
      </AdminPageHeader>
      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}
      {editing && (
        <AdminPanel title={editing === 'new' ? 'New style' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <StyleForm key={editing === 'new' ? 'new' : editing.id} style={editing === 'new' ? null : editing} onSaved={saved} />
        </AdminPanel>
      )}
      {body}
    </div>
  );
}