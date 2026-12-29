import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { loadAnimeIndex, searchIndex } from '../services/titleIndex';
import { entryPath, getList, KINDS } from '../utils/myList';
import { addSearch, clearSearches, getSearches } from '../utils/searchHistory';
import { animePath } from '../utils/titles';
import Dialog from './Dialog';
import Icon from './Icon';
import './QuickSearch.css';

const SHORTCUTS = [
  { label: 'Pilihkan untukku', icon: 'shuffle', to: '/acak' },
  { label: 'Jadwal tayang', icon: 'calendar', to: '/schedule' },
  { label: 'Daftar Saya', icon: 'bookmark', to: '/daftar' },
];
const KIND_LABEL = { anime: 'Anime', donghua: 'Donghua', komik: 'Komik' };
const searchPath = (query) => `/search?q=${encodeURIComponent(query)}`;

const readOwnTitles = () => KINDS.flatMap((kind) => getList(kind).map((e) => ({ kind, id: e.id, title: String(e.title ?? '') })));

const QuickSearch = ({ onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState([]);
  const [active, setActive] = useState(0);
  const recent = useUserData(getSearches);
  const own = useUserData(readOwnTitles);
  const text = query.trim();

  // Suggestions are a bonus: searching works without the index.
  useEffect(() => {
    let mounted = true;
    loadAnimeIndex().then((list) => { if (mounted) setIndex(list); }, () => {});
    return () => { mounted = false; };
  }, []);

  const options = useMemo(() => {
    if (!text) {
      return [...recent.map((q) => ({ label: q, icon: 'history', to: searchPath(q), search: q })), ...SHORTCUTS];
    }
    const needle = text.toLowerCase();
    const mine = own.filter((e) => e.title.toLowerCase().includes(needle)).slice(0, 3)
      .map((e) => ({ label: e.title, hint: `${KIND_LABEL[e.kind]}, di daftarmu`, icon: 'bookmark', to: entryPath(e.kind, e.id) }));
    const known = new Set(mine.map((o) => o.to));
    const anime = searchIndex(index, text, 7)
      .map((a) => ({ label: a.title, hint: 'Anime', icon: 'play', to: animePath('otakudesu', a.animeId) }))
      .filter((o) => !known.has(o.to));
    return [
      { label: `Cari "${text}"`, hint: 'Anime, donghua, dan komik', icon: 'search', to: searchPath(text), search: text },
      ...mine,
      ...anime,
    ];
  }, [text, recent, own, index]);

  const choose = (option) => {
    if (!option) return;
    if (option.search) addSearch(option.search);
    onClose();
    navigate(option.to);
  };

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const next = (active + step + options.length) % options.length;
      setActive(next);
      document.getElementById(`qs-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose(options[active]);
    }
  };

  return (
    <Dialog label="Pencarian cepat" className="quick-search" onClose={onClose}>
      <div className="quick-search__field">
        <Icon name="search" size={20} />
        <input
          type="text"
          role="combobox"
          aria-label="Cari judul"
          aria-expanded="true"
          aria-controls="qs-list"
          aria-activedescendant={options[active] ? `qs-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Ketik judul anime, donghua, atau komik"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          autoFocus
        />
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup pencarian"><Icon name="close" size={18} /></button>
      </div>
      {!text && recent.length > 0 && (
        <div className="quick-search__head">
          <span>Pencarian terakhir</span>
          <button type="button" onClick={() => { clearSearches(); setActive(0); }}>Hapus</button>
        </div>
      )}
      {/* Focus stays in the field; the list is driven by aria-activedescendant. */}
      <ul id="qs-list" role="listbox" aria-label="Saran">
        {options.map((option, i) => (
          <li
            key={`${option.to}:${option.icon}`}
            id={`qs-${i}`}
            role="option"
            aria-selected={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(option)}
          >
            <Icon name={option.icon} size={18} />
            <span className="quick-search__label">{option.label}</span>
            {option.hint && <span className="quick-search__hint">{option.hint}</span>}
          </li>
        ))}
      </ul>
    </Dialog>
  );
};

export default QuickSearch;
