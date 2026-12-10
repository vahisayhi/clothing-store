import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { deleteImage, updateImage } from '../../../services/admin.service.js';
import ProductThumb from '../../outfit/ProductThumb.jsx';
import Button from '../../ui/Button.jsx';
import EmptyState from '../../ui/EmptyState.jsx';
import AdminPanel from '../AdminPanel.jsx';
import ConfirmAction from '../ConfirmAction.jsx';
import ImageForm from './ImageForm.jsx';

function buildGroups(images, colors) {
  const groups = [{ key: 'shared', label: 'Shared / all colors', hint: 'Shown when the selected color has no images of its own.', images: images.filter((i) => !i.color) }];
  for (const color of colors) {
    groups.push({ key: `color:${color}`, label: color, hint: 'Customers see only these images when this color is selected.', images: images.filter((i) => i.color === color) });
  }
  const orphans = images.filter((i) => i.color && !colors.includes(i.color));
  if (orphans.length > 0) {
    groups.push({ key: 'orphans', label: 'Color no longer used by any variant', hint: 'These images are never shown. Reassign or delete them.', images: orphans, warn: true });
  }
  return groups;
}

export default function ProductImagesManager({ product, onChanged }) {
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');
  const { run, busy } = useAction();

  const colors = [...new Set(product.variants.map((variant) => variant.colorName))];
  const groups = buildGroups(product.images, colors);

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

  const renderImage = (image) => (
    <li key={image.id} className="image-card">
      <div className="image-card__media">
        <ProductThumb url={image.url} alt={image.altText || ''} name={product.name} />
      </div>
      <p className="image-card__meta">
        {image.isPrimary && <span className="tag">Primary</span>}
        <span className={`tag${image.color ? '' : ' tag--off'}`}>{image.color ?? 'Shared'}</span>
        Order {image.sortOrder}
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
  );

  return (
    <div className="admin-stack">
      <div className="admin-section__head">
        <p className="field__hint">Images are stored as URLs. The primary image is used on product cards and lists. Each color can have its own gallery.</p>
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
            colors={colors}
            image={editing === 'new' ? null : editing}
            onSaved={saved}
          />
        </AdminPanel>
      )}
      {product.images.length === 0 ? (
        <EmptyState title="No images yet" message="Add an image URL so the product has a picture in the store." />
      ) : (
        groups.map((group) => (
          <section key={group.key} className="image-group">
            <h3 className="image-group__title">
              {group.label}
              <span className="image-group__count">{group.images.length} image{group.images.length === 1 ? '' : 's'}</span>
            </h3>
            <p className={group.warn ? 'field__error' : 'field__hint'}>{group.hint}</p>
            {group.images.length > 0 && <ul className="image-grid">{group.images.map(renderImage)}</ul>}
          </section>
        ))
      )}
    </div>
  );
}