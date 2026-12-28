const SkeletonGrid = ({ count = 18, label = 'Memuat...' }) => (
  <div role="status">
    <span className="visually-hidden">{label}</span>
    <div className="anime-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="skeleton card-image-wrapper" />
          <div className="skeleton skeleton-line" />
        </div>
      ))}
    </div>
  </div>
);

export default SkeletonGrid;
