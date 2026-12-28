import { useState } from 'react';

/** Mount with `key={query}` so the field follows the address bar. */
const SearchForm = ({ query, onSearch, placeholder }) => {
  const [draft, setDraft] = useState(query);
  return (
    <form className="search-form" role="search" onSubmit={(e) => { e.preventDefault(); onSearch(draft.trim()); }}>
      <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="btn btn-primary">Cari</button>
    </form>
  );
};

export default SearchForm;
