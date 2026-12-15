import ChangePasswordForm from '../components/profile/ChangePasswordForm.jsx';
import ProfileForm from '../components/profile/ProfileForm.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ProfilePage() {
  usePageTitle('Profile');
  const { user } = useAuth();

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Profile' }]} />
      <SectionHeading as="h1" eyebrow="Your account" title="My" outline="profile" />

      <div className="account-grid">
        <div className="account-block">
          <h2 className="account-block__title">Personal details</h2>
          <ProfileForm key={user.id} />
        </div>
        <div className="account-block">
          <h2 className="account-block__title">Password</h2>
          <ChangePasswordForm />
        </div>
      </div>

      {user.role === 'CUSTOMER' && (
        <div className="account-links">
          <ButtonLink to="/orders" variant="secondary">Your orders</ButtonLink>
          <ButtonLink to="/saved-outfits" variant="secondary">Saved outfits</ButtonLink>
        </div>
      )}
    </section>
  );
}