import { Link } from 'react-router-dom';

const classes = ({ variant = 'primary', size, block, loading, className = '' }) =>
  ['btn', `btn--${variant}`, size === 'sm' && 'btn--sm', block && 'btn--block', loading && 'is-loading', className]
    .filter(Boolean)
    .join(' ');

// variant: 'primary' (default) | 'secondary' | 'link'
export default function Button({ variant, size, block, loading, className, disabled, type = 'button', children, ...props }) {
  return (
    <button
      type={type}
      className={classes({ variant, size, block, loading, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

// Same look, but a router link
export function ButtonLink({ variant, size, block, className, children, ...props }) {
  return (
    <Link className={classes({ variant, size, block, className })} {...props}>
      {children}
    </Link>
  );
}