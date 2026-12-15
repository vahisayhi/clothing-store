// Full page for "404" / "403" style messages. The big code is decorative outline type.
export default function StatusPage({ code, title, message, children }) {
  return (
    <section className="container status-page">
      <p className="status-page__code text-outline" aria-hidden="true">{code}</p>
      <h1 className="status-page__title">{title}</h1>
      <p className="status-page__text">{message}</p>
      <div className="status-page__actions">{children}</div>
    </section>
  );
}