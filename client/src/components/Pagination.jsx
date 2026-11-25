export default function Pagination({ meta, onChange }) {
  if (!meta) return null;
  const { page, pages, total } = meta;
  return (
    <div className="pagination">
      <span className="muted">{total} record{total === 1 ? '' : 's'}</span>
      {pages > 1 && (
        <div className="pagination-controls">
          <button className="btn btn-sm btn-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-sm btn-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}