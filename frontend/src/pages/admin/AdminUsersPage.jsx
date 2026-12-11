import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import DataTable from '../../components/admin/DataTable.jsx';
import StateTag from '../../components/admin/StateTag.jsx';
import Pagination from '../../components/catalog/Pagination.jsx';
import SearchForm from '../../components/catalog/SearchForm.jsx';
import Button, { ButtonLink } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import SelectField from '../../components/ui/SelectField.jsx';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getAdminUsers } from '../../services/admin.service.js';
import { formatDateTime } from '../../utils/date.js';

const PAGE_SIZE = 10;
const ROLE_OPTIONS = [
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'ADMIN', label: 'Admins' },
];
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function AdminUsersPage() {
  usePageTitle('Admin · Users');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const search = params.get('search')?.trim().slice(0, 100) || '';
  const role = ['CUSTOMER', 'ADMIN'].includes(params.get('role')) ? params.get('role') : '';
  const isActive = ['true', 'false'].includes(params.get('isActive')) ? params.get('isActive') : '';

  const query = { page, limit: PAGE_SIZE, ...(search && { search }), ...(role && { role }), ...(isActive && { isActive }) };
  const users = useAsync((signal) => getAdminUsers(query, signal), [JSON.stringify(query)]);

  const meta = users.data?.meta;
  const rows = users.data?.data ?? [];
  const hasFilters = Boolean(search || role || isActive);

  function update(changes) {
    const { page: nextPage, ...rest } = changes;
    const next = { search, role, isActive, ...rest };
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
      key: 'name',
      label: 'User',
      render: (u) => (
        <>
          <Link className="table__link" to={`/admin/users/${u.id}`}>{u.fullName}</Link>
          <span className="table__sub">{u.email}</span>
        </>
      ),
    },
    { key: 'phone', label: 'Phone', render: (u) => u.phone || '—' },
    { key: 'role', label: 'Role', render: (u) => <span className="tag">{u.role === 'ADMIN' ? 'Admin' : 'Customer'}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (u) => (
        <>
          <StateTag active={u.isActive} />
          <StateTag active={Boolean(u.emailVerifiedAt)} onLabel="Verified" offLabel="Unverified" />
        </>
      ),
    },
    { key: 'orders', label: 'Orders', className: 'num', render: (u) => u.orderCount },
    { key: 'joined', label: 'Joined', render: (u) => formatDateTime(u.createdAt) },
    { key: 'actions', label: '', render: (u) => <ButtonLink to={`/admin/users/${u.id}`} variant="link">Manage</ButtonLink> },
  ];

  let body;
  if (users.error) {
    body = <ErrorState title="We could not load the users" message={users.error.message} onRetry={users.reload} />;
  } else if (!users.data) {
    body = <LoadingState label="Loading users…" />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title="No users match"
        message="Try a different search or clear the filters."
        action={hasFilters ? <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button> : null}
      />
    );
  } else if (rows.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = (
      <>
        <DataTable caption="Users" columns={columns} rows={rows} busy={users.loading} />
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(next) => update({ page: next })} />}
      </>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader eyebrow="People" title="Users">
        {meta ? `${meta.totalItems} user${meta.totalItems === 1 ? '' : 's'}` : 'Manage customer and admin accounts.'}
      </AdminPageHeader>

      <div className="admin-filters">
        <SearchForm value={search} placeholder="Name, email or phone" onSubmit={(text) => update({ search: text })} />
        <SelectField label="Role" name="role" value={role} onChange={(event) => update({ role: event.target.value })} options={ROLE_OPTIONS} placeholder="Any role" />
        <SelectField label="Status" name="isActive" value={isActive} onChange={(event) => update({ isActive: event.target.value })} options={STATUS_OPTIONS} placeholder="Any status" />
      </div>

      {body}
    </div>
  );
}