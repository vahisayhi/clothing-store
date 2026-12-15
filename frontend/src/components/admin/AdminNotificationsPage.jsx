import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import NotificationItem from '../../components/admin/notifications/NotificationItem.jsx';
import Pagination from '../../components/catalog/Pagination.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import useAction from '../../hooks/useAction.js';
import useAsync from '../../hooks/useAsync.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/notification.service.js';

const PAGE_SIZE = 10;
const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function AdminNotificationsPage() {
  usePageTitle('Admin · Notifications');
  const { unread, refresh } = useNotifications();
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const unreadOnly = params.get('unreadOnly') === 'true';
  const [problem, setProblem] = useState('');
  const { run, busy } = useAction();

  const query = { page, limit: PAGE_SIZE, ...(unreadOnly && { unreadOnly: true }) };
  const list = useAsync((signal) => getNotifications(query, signal), [JSON.stringify(query)]);
  const meta = list.data?.meta;
  const items = list.data?.data ?? [];

  function update({ page: nextPage = 1, unreadOnly: nextUnread = unreadOnly }) {
    const sp = new URLSearchParams();
    if (nextUnread) sp.set('unreadOnly', 'true');
    if (nextPage > 1) sp.set('page', String(nextPage));
    setParams(sp);
  }

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) update({ page: meta.totalPages });
  }, [meta, page]);

  const afterChange = () => {
    list.reload();
    refresh();
  };

  async function markOne(n) {
    setProblem('');
    const result = await run(() => markNotificationRead(n.id));
    if (result.skipped) return;
    if (result.error) setProblem(result.error.message);
    else afterChange();
  }

  async function markAll() {
    setProblem('');
    const result = await run(markAllNotificationsRead);
    if (result.skipped) return;
    if (result.error) setProblem(result.error.message);
    else afterChange();
  }

  const onOpen = (n) => {
    if (!n.isRead) markNotificationRead(n.id).then(refresh).catch(() => {});
  };

  let body;
  if (list.error) body = <ErrorState title="We could not load the notifications" message={list.error.message} onRetry={list.reload} />;
  else if (!list.data) body = <LoadingState label="Loading notifications…" />;
  else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
        message={unreadOnly ? 'You are all caught up.' : 'New orders will appear here.'}
        action={unreadOnly ? <Button variant="secondary" onClick={() => update({ unreadOnly: false })}>Show all</Button> : null}
      />
    );
  } else if (items.length === 0) body = <LoadingState label="Loading…" />;
  else {
    body = (
      <>
        <ul className={`notice-list notice-list--page${list.loading ? ' is-busy' : ''}`} aria-busy={list.loading}>
          {items.map((n) => <NotificationItem key={n.id} notification={n} onOpen={onOpen} onMarkRead={markOne} busy={busy} />)}
        </ul>
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(next) => update({ page: next })} />}
      </>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        eyebrow="Sales"
        title="Notifications"
        actions={<Button variant="secondary" size="sm" disabled={busy || unread === 0} onClick={markAll}>Mark all as read</Button>}
      >
        {unread > 0 ? `${unread} unread` : 'Everything has been read.'}
      </AdminPageHeader>
      <div className="admin-checks__row">
        <label className="check">
          <input type="checkbox" checked={unreadOnly} onChange={(event) => update({ unreadOnly: event.target.checked })} />
          <span>Unread only</span>
        </label>
      </div>
      {problem && <p className="inline-notice inline-notice--error" role="alert">{problem}</p>}
      {body}
    </div>
  );
}