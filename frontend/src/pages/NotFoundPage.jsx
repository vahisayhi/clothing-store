import { ButtonLink } from '../components/ui/Button.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <StatusPage code="404" title="Page not found" message="The page you are looking for does not exist or has moved.">
      <ButtonLink to="/">Back to home</ButtonLink>
      <ButtonLink to="/products" variant="secondary">Browse the shop</ButtonLink>
    </StatusPage>
  );
}