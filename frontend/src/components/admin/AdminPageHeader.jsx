export default function AdminPageHeader({ eyebrow, title, actions, children }) {
  return (
    <header className="admin-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="admin-head__title">{title}</h1>
        {children && <div className="admin-head__text">{children}</div>}
      </div>
      {actions && <div className="admin-head__actions">{actions}</div>}
    </header>
  );
}