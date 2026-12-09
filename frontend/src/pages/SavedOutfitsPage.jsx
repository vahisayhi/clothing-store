import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Pagination from '../components/catalog/Pagination.jsx';
import SavedOutfitCard from '../components/saved-outfit/SavedOutfitCard.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getSavedOutfits } from '../services/savedOutfit.service.js';

const PAGE_SIZE = 10;

const readPage = (value) => (/^\d{1,6}$/.test(value ?? '') && Number(value) > 0 ? Number(value) : 1);

export default function SavedOutfitsPage() {
  usePageTitle('Saved outfits');
  const [params, setParams] = useSearchParams();
  const page = readPage(params.get('page'));
  const topRef = useRef(null);
  const { data, error, loading, reload } = useAsync((signal) => getSavedOutfits({ page, limit: PAGE_SIZE }, signal), [page]);

  const meta = data?.meta;
  const outfits = data?.data ?? [];

  useEffect(() => {
    if (meta && meta.totalItems > 0 && page > meta.totalPages) {
      setParams(meta.totalPages > 1 ? { page: String(meta.totalPages) } : {}, { replace: true });
    }
  }, [meta, page, setParams]);

  const goTo = (next) => {
    setParams(next > 1 ? { page: String(next) } : {});
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  let body;
  if (error) {
    body = <ErrorState title="We could not load your saved outfits" message={error.message} onRetry={reload} />;
  } else if (!data) {
    body = <LoadingState label="Loading your saved outfits…" />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title="No saved outfits yet"
        message="Build an outfit with the Style Assistant and save the ones you like."
        action={<ButtonLink to="/outfit-finder">Open the Outfit Finder</ButtonLink>}
      />
    );
  } else if (outfits.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = (
      <>
        <ul className={`saved-list${loading ? ' is-busy' : ''}`} aria-busy={loading}>
          {outfits.map((outfit) => <SavedOutfitCard key={outfit.id} outfit={outfit} onDeleted={reload} />)}
        </ul>
        {meta.totalPages > 1 && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={goTo} />}
      </>
    );
  }

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Saved outfits' }]} />
      <div ref={topRef} className="scroll-anchor">
        <SectionHeading as="h1" eyebrow="Your account" title="Saved" outline="outfits" />
      </div>
      {meta && meta.totalItems > 0 && (
        <p className="account-count" aria-live="polite">
          {meta.totalItems} {meta.totalItems === 1 ? 'outfit' : 'outfits'}
        </p>
      )}
      {body}
    </section>
  );
}