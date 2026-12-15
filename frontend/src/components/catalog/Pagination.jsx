function visiblePages(page, total) {
  const wanted = [...new Set([1, total, page - 1, page, page + 1])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const result = [];
  wanted.forEach((n, index) => {
    if (index > 0 && n - wanted[index - 1] > 1) result.push('gap');
    result.push(n);
  });
  return result;
}

export default function Pagination({ page, totalPages, onChange }) {
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" className="pagination__step" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <ol className="pagination__pages">
        {visiblePages(page, totalPages).map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} className="pagination__gap" aria-hidden="true">…</li>
          ) : (
            <li key={item}>
              <button
                type="button"
                className={`pagination__page${item === page ? ' is-current' : ''}`}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item}`}
                onClick={() => item !== page && onChange(item)}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ol>
      <p className="pagination__status">Page {page} of {totalPages}</p>
      <button type="button" className="pagination__step" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}