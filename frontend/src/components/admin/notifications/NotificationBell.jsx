import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useNotifications } from '../../../context/NotificationsContext.jsx';
import useAction from '../../../hooks/useAction.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../../../services/notification.service.js';
import Button from '../../ui/Button.jsx';
import ErrorState from '../../ui/ErrorState.jsx';
import LoadingState from '../../ui/LoadingState.jsx';
import NotificationItem from './NotificationItem.jsx';

export default function NotificationBell() {
  const { unread, refresh } = useNotifications();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ items: null, error: null });
  const [problem, setProblem] = useState('');
  const ref = useRef(null);
  const { pathname } = useLocation();
  const { run, busy } = useAction();

  const load = useCallback(async () => {
    try {
      const { data } = await getNotifications({ page: 1, limit: 5 });
      setState({ items: data, error: null });
    } catch (error) {
      setState({ items: null, error });
    }
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => ref.current && !ref.current.contains(event.target) && setOpen(false);
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onOpenItem = (n) => {
    if (!n.isRead) markNotificationRead(n.id).then(refresh).catch(() => {});
  };

  async function readAll() {
    setProblem('');
    const result = await run(markAllNotificationsRead);
    if (result.skipped) return;
    if (result.error) {
      setProblem(result.error.message);
      return;
    }
    await load();
    refresh();
  }

  return (
    <div className="notice-bell" ref={ref}>
      <button type="button" className="notice-bell__button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        <span className="visually-hidden">Notifications{unread > 0 ? `, ${unread} unread` : ''}</span>
        {unread > 0 && <span className="notice-bell__badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="notice-panel" role="dialog" aria-label="Notifications">
          <div className="notice-panel__head">
            <h2>Notifications</h2>
            <Button variant="link" disabled={busy || unread === 0} onClick={readAll}>Mark all as read</Button>
          </div>
          {problem && <p className="inline-notice inline-notice--error" role="alert">{problem}</p>}
          {state.error && <ErrorState title="Could not load" message={state.error.message} onRetry={load} />}
          {!state.error && !state.items && <LoadingState label="Loading…" />}
          {state.items && state.items.length === 0 && <p className="notice-panel__empty">No notifications yet.</p>}
          {state.items && state.items.length > 0 && (
            <ul className="notice-list">
              {state.items.map((n) => <NotificationItem key={n.id} notification={n} compact onOpen={onOpenItem} />)}
            </ul>
          )}
          <Link to="/admin/notifications" className="notice-panel__all">View all notifications</Link>
        </div>
      )}
    </div>
  );
}