import Icon from './Icon';

/** Error state for a page or a list (DESIGN.md §5). */
const ErrorPage = ({ title, message, onRetry }) => (
  <div className="error-container main-container" role="alert">
    <div className="error-icon" aria-hidden="true"><Icon name="alert" size={28} /></div>
    <h2>{title}</h2>
    <p className="error-hint">{message}</p>
    <div className="error-actions">
      <button type="button" className="btn btn-primary" onClick={onRetry}><Icon name="refresh" size={18} /> Coba lagi</button>
    </div>
  </div>
);

export default ErrorPage;
