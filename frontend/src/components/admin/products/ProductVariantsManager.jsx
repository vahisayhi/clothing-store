import { useState } from 'react';
import { deleteVariant } from '../../../services/admin.service.js';
import { formatPrice } from '../../../utils/format.js';
import Button from '../../ui/Button.jsx';
import EmptyState from '../../ui/EmptyState.jsx';
import AdminPanel from '../AdminPanel.jsx';
import ConfirmAction from '../ConfirmAction.jsx';
import DataTable from '../DataTable.jsx';
import StateTag from '../StateTag.jsx';
import VariantForm from './VariantForm.jsx';

export default function ProductVariantsManager({ product, onChanged }) {
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState('');

  const saved = (message) => {
    setEditing(null);
    setFlash(message);
    onChanged();
  };

  const columns = [
    {
      key: 'color',
      label: 'Color',
      render: (v) => (
        <span className="cart-item__meta">
          <span className="cart-item__dot" style={v.colorHex ? { background: v.colorHex } : undefined} aria-hidden="true" />
          {v.colorName}
        </span>
      ),
    },
    { key: 'size', label: 'Size', render: (v) => v.size },
    { key: 'sku', label: 'SKU', render: (v) => v.sku },
    { key: 'stock', label: 'Stock', className: 'num', render: (v) => v.stockQuantity },
    {
      key: 'price',
      label: 'Price',
      className: 'num',
      render: (v) => (
        <>
          {formatPrice(v.price)}
          {v.priceOverride !== null && <span className="table__sub">Override</span>}
        </>
      ),
    },
    { key: 'status', label: 'Status', render: (v) => <StateTag active={v.isActive} /> },
    {
      key: 'actions',
      label: '',
      render: (v) => (
        <div className="table__actions">
          <Button variant="link" onClick={() => { setFlash(''); setEditing(v); }}>Edit</Button>
          <ConfirmAction
            label="Delete"
            title="Delete this variant?"
            message={`${v.colorName} · ${v.size} (${v.sku}) will be removed. Variants that appear in orders cannot be deleted; deactivate them instead.`}
            confirmLabel="Delete variant"
            onConfirm={async () => {
              await deleteVariant(v.id);
              setEditing((current) => (current && current !== 'new' && current.id === v.id ? null : current));
              setFlash('Variant deleted.');
              onChanged();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="admin-stack">
      <div className="admin-section__head">
        <p className="field__hint">The price shown is the effective price: the override when set, otherwise the product price.</p>
        <Button variant="secondary" size="sm" onClick={() => { setFlash(''); setEditing('new'); }}>Add variant</Button>
      </div>
      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}
      {editing && (
        <AdminPanel title={editing === 'new' ? 'New variant' : `Edit ${editing.sku}`} onClose={() => setEditing(null)}>
          <VariantForm
            key={editing === 'new' ? 'new' : editing.id}
            productId={product.id}
            basePrice={product.basePrice}
            variant={editing === 'new' ? null : editing}
            onSaved={saved}
          />
        </AdminPanel>
      )}
      {product.variants.length === 0 ? (
        <EmptyState title="No variants yet" message="A product needs at least one active variant with stock before customers can buy it." />
      ) : (
        <DataTable caption="Variants" columns={columns} rows={product.variants} />
      )}
    </div>
  );
}