import Button from './Button.jsx';

export default function ErrorState({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again', fullPage = false }) {
  return (
    <div className={`state state--error${fullPage ? ' state--page' : ''}`} role="alert">
      <h2 className="state__title">{title}</h2>
      {message && <p className="state__text">{message}</p>}
      {onRetry && <Button variant="secondary" onClick={onRetry}>{retryLabel}</Button>}
    </div>
  );
}