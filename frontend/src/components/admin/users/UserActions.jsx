import { updateAdminUser } from '../../../services/admin.service.js';
import ConfirmAction from '../ConfirmAction.jsx';

export default function UserActions({ user, isSelf, onChanged }) {
  if (isSelf) return <p className="field__hint">This is your own account. You cannot change your own role or status.</p>;

  const nextRole = user.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN';
  const roleLabel = nextRole === 'ADMIN' ? 'Make admin' : 'Make customer';

  return (
    <div className="admin-actions-row">
      <ConfirmAction
        variant="secondary"
        label={roleLabel}
        title={`${roleLabel}?`}
        message={
          nextRole === 'ADMIN'
            ? `${user.fullName} will get full access to the admin area immediately.`
            : `${user.fullName} will lose access to the admin area immediately.`
        }
        confirmLabel={roleLabel}
        onConfirm={async () => {
          await updateAdminUser(user.id, { role: nextRole });
          onChanged(`${user.fullName} is now ${nextRole === 'ADMIN' ? 'an admin' : 'a customer'}.`);
        }}
      />
      <ConfirmAction
        variant="secondary"
        label={user.isActive ? 'Deactivate account' : 'Reactivate account'}
        title={user.isActive ? 'Deactivate this account?' : 'Reactivate this account?'}
        message={
          user.isActive
            ? `${user.fullName} will be logged out immediately and will not be able to log in. Their orders are kept.`
            : `${user.fullName} will be able to log in again.`
        }
        confirmLabel={user.isActive ? 'Deactivate' : 'Reactivate'}
        onConfirm={async () => {
          await updateAdminUser(user.id, { isActive: !user.isActive });
          onChanged(user.isActive ? 'Account deactivated.' : 'Account reactivated.');
        }}
      />
    </div>
  );
}