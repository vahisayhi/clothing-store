import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import StateTag from '../../components/admin/StateTag.jsx';
import UserActions from '../../components/admin/users/UserActions.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import StatusPage from '../../components/ui/StatusPage.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getAdminUser } from '../../services/admin.service.js';
import { formatDateTime } from '../../utils/date.js';
import { isNotFound } from '../../utils/errors.js';

export default function AdminUserDetailPage() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const valid = /^\d{1,10}$/.test(id);
  const { data: user, error, reload } = useAsync((signal) => (valid ? getAdminUser(id, signal) : Promise.resolve(null)), [id]);
  const [flash, setFlash] = useState('');
  usePageTitle(user ? `Admin · ${user.fullName}` : 'Admin · User');

  if (!valid || (error && isNotFound(error))) {
    return (
      <StatusPage code="404" title="User not found" message="This user does not exist.">
        <ButtonLink to="/admin/users">Back to users</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState title="We could not load this user" message={error.message} onRetry={reload} />;
  if (!user || String(user.id) !== id) return <LoadingState label="Loading the user…" />;

  const changed = (message) => {
    setFlash(message ?? '');
    reload();
  };

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="User" title={user.fullName} actions={<Link className="table__link" to="/admin/users">Back to users</Link>}>
        {user.email}
      </AdminPageHeader>

      {flash && <p className="inline-notice inline-notice--success" role="status">{flash}</p>}

      <div className="account-grid">
        <section className="account-block">
          <h2 className="account-block__title">Account</h2>
          <dl className="details">
            <div><dt className="eyebrow">Role</dt><dd>{user.role === 'ADMIN' ? 'Admin' : 'Customer'}</dd></div>
            <div><dt className="eyebrow">Status</dt><dd><StateTag active={user.isActive} /></dd></div>
            <div>
              <dt className="eyebrow">Email verified</dt>
              <dd>{user.emailVerifiedAt ? `Yes, ${formatDateTime(user.emailVerifiedAt)}` : 'Not verified'}</dd>
            </div>
            <div><dt className="eyebrow">Phone</dt><dd>{user.phone || '—'}</dd></div>
            <div><dt className="eyebrow">Default address</dt><dd>{user.defaultAddress || '—'}</dd></div>
            <div><dt className="eyebrow">Joined</dt><dd>{formatDateTime(user.createdAt)}</dd></div>
            <div><dt className="eyebrow">Orders</dt><dd>{user.orderCount}</dd></div>
            <div><dt className="eyebrow">Saved outfits</dt><dd>{user.savedOutfitCount}</dd></div>
          </dl>
          {user.orderCount > 0 && (
            <ButtonLink to={`/admin/orders?search=${encodeURIComponent(user.email)}`} variant="link">View their orders</ButtonLink>
          )}
        </section>

        <section className="account-block">
          <h2 className="account-block__title">Manage</h2>
          <UserActions user={user} isSelf={me.id === user.id} onChanged={changed} />
        </section>
      </div>
    </div>
  );
}