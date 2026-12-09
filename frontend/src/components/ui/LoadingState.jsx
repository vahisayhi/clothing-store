export default function LoadingState({ label = 'Loading…', fullPage = false }) {
  return (
    <div className={`state${fullPage ? ' state--page' : ''}`} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p className="state__text">{label}</p>
    </div>
  );
}