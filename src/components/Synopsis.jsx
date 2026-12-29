import { useState } from 'react';

const LONG = 280;

const Synopsis = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <p className="synopsis synopsis--missing">Sinopsis belum tersedia.</p>;
  const long = text.length > LONG;
  return (
    <div className="synopsis">
      <p className={long && !expanded ? 'synopsis__text--clamped' : undefined}>{text}</p>
      {long && (
        <button type="button" className="synopsis__toggle" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
          {expanded ? 'Ringkas' : 'Selengkapnya'}
        </button>
      )}
    </div>
  );
};

export default Synopsis;
