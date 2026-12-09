import { Link, useNavigate } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import ProductForm from '../../components/admin/products/ProductForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getAdminCategories, getAdminStyles } from '../../services/admin.service.js';

export default function AdminProductCreatePage() {
  usePageTitle('Admin · New product');
  const navigate = useNavigate();
  const categories = useAsync((signal) => getAdminCategories(signal), []);
  const styles = useAsync((signal) => getAdminStyles(signal), []);

  const failed = categories.error || styles.error;
  const ready = categories.data && styles.data;

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="Catalog" title="New product" actions={<Link className="table__link" to="/admin/products">Back to products</Link>}>
        Create the product first. You can add variants and images on the next page.
      </AdminPageHeader>
      {failed && (
        <ErrorState
          title="We could not load the form options"
          message={failed.message}
          onRetry={() => {
            categories.reload();
            styles.reload();
          }}
        />
      )}
      {!failed && !ready && <LoadingState label="Loading…" />}
      {!failed && ready && (
        <ProductForm
          categories={categories.data}
          styles={styles.data}
          onSaved={(product) => navigate(`/admin/products/${product.id}`, { state: { flash: 'Product created. Add variants and images below.' } })}
        />
      )}
    </div>
  );
}