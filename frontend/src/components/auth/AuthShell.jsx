// Shared two-column layout of the login and register pages.
export default function AuthShell({ eyebrow, title, subtitle, notice, children, footer }) {
  return (
    <section className="auth">
      <aside className="auth__aside" aria-hidden="true">
        <p className="display text-outline">Aicolate</p>
      </aside>
      <div className="auth__panel">
        <div className="auth__box">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="auth__title">{title}</h1>
          {subtitle && <p className="auth__subtitle">{subtitle}</p>}
          {notice && <div className="notice">{notice}</div>}
          {children}
          {footer && <p className="auth__footer">{footer}</p>}
        </div>
      </div>
    </section>
  );
}