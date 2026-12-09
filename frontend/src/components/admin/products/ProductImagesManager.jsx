import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { deleteImage, updateImage } from '../../../services/admin.service.js';
import ProductThumb from '../../outfit/ProductThumb.jsx';
import Button from '../../ui/Button.jsx';
import EmptyState from '../../ui/EmptyState.jsx';
import AdminPanel from '../AdminPanel.jsx';
import ConfirmAction from '../ConfirmAction.jsx';
import ImageForm from './ImageForm.jsx';

export default function ProductImagesManager({ product, onChanged }) {
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');
  const { run, busy } = useAction();

  const saved = (message) => {
    setEditing(null);
    setFlash(message);
    onChanged();
  };

  async function makePrimary(image) {
    setError('');
    setFlash('');
    const result = await run(() => updateImage(image.id, { isPrimary: true }));
    if (result.skipped) return;
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setFlash('Primary image changed.');
    onChanged();
  }

  return (
    <div className="admin-stack">
      <div className="admin-section__head">
        <p className="field__hint">Images are stored as URLs. The primary image is shown first in the store.</p>
        <Button variant="secondary" size="sm" onClick={() => { setFlash(''); setEditing('new'); }}>Add image</Button>
      </div>
      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}
      {error && <p className="inline-notice inline-notice--error" role="alert">{error}</p>}
      {editing && (
        <AdminPanel title={editing === 'new' ? 'New image' : 'Edit image'} onClose={() => setEditing(null)}>
          <ImageForm
            key={editing === 'new' ? 'new' : editing.id}
            productId={product.id}
            productName={product.name}
            image={editing === 'new' ? null : editing}
            onSaved={saved}
          />
        </AdminPanel>
      )}
      {product.images.length === 0 ? (
        <EmptyState title="No images yet" message="Add an image URL so the product has a picture in the store." />
      ) : (
        <ul className="image-grid">
          {product.images.map((image) => (
            <li key={image.id} className="image-card">
              <div className="image-card__media">
                <ProductThumb url={image.url} alt={image.altText || ''} name={product.name} />
              </div>
              <p className="image-card__meta">
                {image.isPrimary && <span className="tag">Primary</span>} Order {image.sortOrder}
              </p>
              {image.altText && <p className="table__sub">{image.altText}</p>}
              <div className="table__actions">
                <Button variant="link" onClick={() => { setFlash(''); setEditing(image); }}>Edit</Button>
                {!image.isPrimary && <Button variant="link" disabled={busy} onClick={() => makePrimary(image)}>Make primary</Button>}
                <ConfirmAction
                  label="Delete"
                  title="Delete this image?"
                  message="The image is removed from this product. If it is the primary image, the next one becomes primary."
                  confirmLabel="Delete image"
                  onConfirm={async () => {
                    await deleteImage(image.id);
                    setEditing((current) => (current && current !== 'new' && current.id === image.id ? null : current));
                    setFlash('Image deleted.');
                    onChanged();
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}