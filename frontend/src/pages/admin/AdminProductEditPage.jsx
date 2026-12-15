import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import ConfirmAction from '../../components/admin/ConfirmAction.jsx';
import ProductForm from '../../components/admin/products/ProductForm.jsx';
import ProductImagesManager from '../../components/admin/products/ProductImagesManager.jsx';
import ProductStylesEditor from '../../components/admin/products/ProductStylesEditor.jsx';
import ProductVariantsManager from '../../components/admin/products/ProductVariantsManager.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import StatusPage from '../../components/ui/StatusPage.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { deleteProduct, getAdminCategories, getAdminProduct, getAdminStyles } from '../../services/admin.service.js';
import { isNotFound } from '../../utils/errors.js';

export default function AdminProductEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const valid = /^\d{1,10}$/.test(id);
  const product = useAsync((signal) => (valid ? getAdminProduct(id, signal) : Promise.resolve(null)), [id]);
  const categories = useAsync((signal) => getAdminCategories(signal), []);
  const styles = useAsync((signal) => getAdminStyles(signal), []);
  const [flash, setFlash] = useState(location.state?.flash ?? '');
  const p = product.data;
  usePageTitle(p ? `Admin · ${p.name}` : 'Admin · Product');

  if (!valid || (product.error && isNotFound(product.error))) {
    return (
      <StatusPage code="404" title="Product not found" message="This product does not exist.">
        <ButtonLink to="/admin/products">Back to products</ButtonLink>
      </StatusPage>
    );
  }
  if (product.error) return <ErrorState title="We could not load this product" message={product.error.message} onRetry={product.reload} />;
  if (!p || String(p.id) !== id) return <LoadingState label="Loading the product…" />;

  const formKey = [p.name, p.slug, p.description, p.basePrice, p.category.id, p.audience, p.season, p.occasions.join(), p.isActive, p.isFeatured].join('|');
  const listsReady = categories.data && styles.data;
  const listsError = categories.error || styles.error;
  const changed = () => product.reload();

  return (
    <div className="admin-page">
      <AdminPageHeader
        eyebrow="Product"
        title={p.name}
        actions={
          <>
            <Link className="table__link" to="/admin/products">Back to products</Link>
            {p.isActive && <ButtonLink to={`/products/${p.slug}`} variant="secondary" size="sm">View in store</ButtonLink>}
            <ConfirmAction
              variant="secondary"
              size="sm"
              label="Delete product"
              title="Delete this product?"
              message={`“${p.name}” and its variants and images will be removed. If it appears in orders or saved outfits, deletion is refused and you should deactivate it instead.`}
              confirmLabel="Delete product"
              onConfirm={async () => {
                await deleteProduct(p.id);
                navigate('/admin/products', { replace: true });
              }}
            />
          </>
        }
      >
        {p.isActive ? 'Visible in the store.' : 'Hidden from customers.'}
      </AdminPageHeader>

      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}

      <section className="admin-section">
        <h2>Details</h2>
        {listsError && (
          <ErrorState
            title="We could not load the form options"
            message={listsError.message}
            onRetry={() => {
              categories.reload();
              styles.reload();
            }}
          />
        )}
        {!listsError && !listsReady && <LoadingState label="Loading…" />}
        {!listsError && listsReady && (
          <ProductForm
            key={formKey}
            product={p}
            categories={categories.data}
            styles={styles.data}
            onSaved={() => {
              setFlash('Product saved.');
              changed();
            }}
          />
        )}
      </section>

      <section className="admin-section">
        <h2>Styles</h2>
        {styles.data ? (
          <ProductStylesEditor key={p.styles.map((style) => style.id).join('-')} product={p} allStyles={styles.data} onChanged={changed} />
        ) : (
          <LoadingState label="Loading styles…" />
        )}
      </section>

      <section className="admin-section">
        <h2>Images</h2>
        <ProductImagesManager product={p} onChanged={changed} />
      </section>

      <section className="admin-section">
        <h2>Variants</h2>
        <ProductVariantsManager product={p} onChanged={changed} />
      </section>
    </div>
  );
}