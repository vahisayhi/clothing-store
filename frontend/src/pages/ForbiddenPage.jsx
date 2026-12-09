import { ButtonLink } from '../components/ui/Button.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ForbiddenPage() {
  usePageTitle('Access denied');
  return (
    <StatusPage code="403" title="Access denied" message="Your account does not have permission to view this page.">
      <ButtonLink to="/">Back to home</ButtonLink>
    </StatusPage>
  );
}