/** Centered load-more control (DESIGN.md §5). Hidden by the caller when exhausted. */
const LoadMoreButton = ({ loading, onClick, error }) => (
  <div className="load-more">
    {error && <p className="error-hint" role="alert">{error}</p>}
    <button type="button" className="btn btn-secondary btn--lg" onClick={onClick} disabled={loading}>
      {loading ? (
        <>
          <span className="spinner spinner--inline" aria-hidden="true" />
          Memuat...
        </>
      ) : error ? 'Coba lagi' : 'Muat lebih banyak'}
    </button>
  </div>
);

export default LoadMoreButton;
