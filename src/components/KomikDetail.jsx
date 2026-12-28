import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { comicAPI } from '../services/api';
import { getKomikHistory, parseChapterNum } from '../utils/komikHistory';
import { isBookmarked, toggleBookmark } from '../utils/bookmarks';
import Icon from './Icon';
import ComicImage from './ComicImage';
import ComicTypeBadge from './ComicTypeBadge';
import { usePageMeta } from '../hooks/usePageMeta';
import './KomikDetail.css';

const RekomCard = ({ comic }) => (
  <Link to={`/komik/${comic.slug}`} className="kd-rekom-card" title={comic.title}>
    <ComicImage src={comic.poster} title={comic.title} coverWidth={112} className="kd-rekom-card__img" width={56} height={80} />
    <div className="kd-rekom-card__info">
      <p className="kd-rekom-card__title">{comic.title}</p>
      <div className="kd-rekom-card__meta">
        <ComicTypeBadge type={comic.type} className="kd-rekom-card__type" />
        {comic.rating && <span className="kd-rekom-card__rating"><Icon name="star" size={12} /> {comic.rating}</span>}
      </div>
    </div>
  </Link>
);

const KomikDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [epSearch, setEpSearch] = useState('');
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [rekomendasi, setRekomendasi] = useState([]);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setSaved(isBookmarked('komik', slug)); }, [slug]);
  usePageMeta({
    title: detail && `Baca ${detail.title} Bahasa Indonesia`,
    description: detail?.synopsis,
    image: detail?.cover,
  });

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const ctrl = new AbortController();
    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      setDetail(null);
      setEpSearch('');
      setSynopsisExpanded(false);
      try {
        const res = await comicAPI.getComicDetail(slug, { signal: ctrl.signal });
        if (!cancelled) setDetail(res);
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          setError(err?.message ?? 'Gagal memuat detail komik');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchDetail();
    return () => { cancelled = true; ctrl.abort(); };
  }, [slug]);

  useEffect(() => {
    if (!detail) return;
    const ctrl = new AbortController();
    // Optional block: stays hidden when it fails.
    comicAPI.getComicRecommendations({ signal: ctrl.signal }).then((res) => setRekomendasi(res.items), () => {});
    return () => ctrl.abort();
  }, [detail]);

  const [chaptersAsc, setChaptersAsc] = useState(false);
  const sortedChapters = useMemo(() => {
    const list = Array.isArray(detail?.chapters) ? detail.chapters : [];
    return chaptersAsc ? [...list].reverse() : list;
  }, [detail?.chapters, chaptersAsc]);

  const filteredChapters = useMemo(() => {
    if (!epSearch.trim()) return sortedChapters;
    const q = epSearch.trim().toLowerCase();
    return sortedChapters.filter((ch) => {
      return ch.title.toLowerCase().includes(q) || ch.slug.toLowerCase().includes(q);
    });
  }, [sortedChapters, epSearch]);

  const handleKeyNav = useCallback((e) => {
    if (e.key === 's' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      document.querySelector('.kd-chapters__search-input')?.focus();
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyNav);
    return () => window.removeEventListener('keydown', handleKeyNav);
  }, [handleKeyNav]);

  const lastRead = useMemo(() => {
    try {
      const h = getKomikHistory();
      return h.find((x) => x.komikSlug === slug) || null;
    } catch { return null; }
  }, [slug]);

  if (loading) {
    return (
      <div className="kd-loading main-container" role="status" aria-live="polite">
        <div className="kd-loading__inner">
          <div className="kd-loading__poster" aria-hidden="true" />
          <div className="kd-loading__lines" aria-hidden="true">
            <div className="kd-loading__line kd-loading__line--title" />
            <div className="kd-loading__line kd-loading__line--sub" />
            <div className="kd-loading__line kd-loading__line--meta" />
            <div className="kd-loading__line" />
          </div>
        </div>
        <span className="visually-hidden">Memuat detail komik…</span>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="error-container main-container">
        <div className="error-icon" aria-hidden="true">
          <Icon name="alert" size={28} />
        </div>
        <h2 className="kd-error__title">Komik tidak bisa dimuat</h2>
        <p className="error-message">{error ?? 'Komik tidak ditemukan'}</p>
        <p className="error-hint">Alamat komik bisa berubah saat sumber data berganti. Coba cari judulnya.</p>
        <div className="error-actions">
          <Link to={`/komik?q=${encodeURIComponent(slug.replace(/-/g, ' '))}`} className="btn btn-primary">
            <Icon name="search" size={16} /> Cari judul ini
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
            <Icon name="arrow-left" size={16} /> Kembali
          </button>
        </div>
      </div>
    );
  }

  const {
    title, cover, rating, otherTitle, status, type, author, artist, release, synopsis, series, reader, genres,
  } = detail;
  const chapters = sortedChapters;
  const totalChaps = chapters.length;

  const firstChapterSlug = chaptersAsc ? chapters[0]?.slug : chapters[chapters.length - 1]?.slug;
  const latestChapterSlug = chaptersAsc ? chapters[chapters.length - 1]?.slug : chapters[0]?.slug;

  const isLongSynopsis = synopsis.length > 300;
  const showFullSynopsis = synopsisExpanded || !isLongSynopsis;

  const filteredRekom = rekomendasi.filter((r) =>
    r.slug !== slug && r.title?.toLowerCase() !== title.toLowerCase()
  );

  const handleBookmark = () => {
    setSaved(toggleBookmark('komik', {
      id: slug,
      title,
      poster: cover,
      url: `/komik/${slug}`,
    }));
  };

  return (
    <div className="kd-content main-container">
      <nav className="kd-breadcrumb" aria-label="Breadcrumb">
        <Link to="/komik">Komik</Link>
        <span className="kd-breadcrumb__sep" aria-hidden="true"><Icon name="chevron-right" size={14} /></span>
        <span className="kd-breadcrumb__current">{title}</span>
      </nav>

      <div className="kd-hero">
        <div className="kd-hero__bg" aria-hidden="true">
          {cover && <ComicImage src={cover} title={title} coverWidth={320} alt="" />}
        </div>
        <div className="kd-hero__gradient" aria-hidden="true" />
        <div className="kd-hero__body">
          <div className="kd-hero__poster-wrap">
            <ComicImage src={cover} title={title} coverWidth={440} className="kd-hero__poster" width={220} height={330} loading="eager" />
            <ComicTypeBadge type={type} className="kd-hero__badge" />
            {rating && (
              <span className="kd-hero__rating">
                <Icon name="star" size={14} /> {rating}
              </span>
            )}
          </div>

          <div className="kd-hero__info">
            <div className="kd-hero__meta-row">
              {status && <span className="kd-hero__status chip chip--accent">{status}</span>}
              {totalChaps > 0 && <span className="kd-hero__chap-count num">{totalChaps} Chapter</span>}
            </div>
            <h1 className="kd-hero__title">{title}</h1>
            {otherTitle && <p className="kd-hero__alt-title">{otherTitle}</p>}

            <div className="kd-hero__details">
              {author && <span className="kd-hero__detail"><span className="kd-hero__detail-label">Pengarang</span> {author}</span>}
              {artist && author !== artist && <span className="kd-hero__detail"><span className="kd-hero__detail-label">Ilustrator</span> {artist}</span>}
              {release && <span className="kd-hero__detail"><span className="kd-hero__detail-label">Rilis</span> {release}</span>}
              {reader && <span className="kd-hero__detail"><span className="kd-hero__detail-label">Pembaca</span> {reader}</span>}
              {series && <span className="kd-hero__detail"><span className="kd-hero__detail-label">Serial</span> {series}</span>}
            </div>

            {genres.length > 0 && (
              <div className="kd-genres">
                {genres.map((g) => (
                  <Link key={g.slug} to={`/komik/genres?genre=${g.slug}`} className="chip kd-genre-tag">{g.title}</Link>
                ))}
              </div>
            )}

            <div className="kd-cta">
              {firstChapterSlug && (
                <Link to={`/komik/read/${firstChapterSlug}`} state={{ komikSlug: slug }} className="btn btn-primary kd-cta__btn">
                  <Icon name="book" size={16} /> Baca dari Awal
                </Link>
              )}
              {latestChapterSlug && latestChapterSlug !== firstChapterSlug && (
                <Link to={`/komik/read/${latestChapterSlug}`} state={{ komikSlug: slug }} className="btn btn-secondary kd-cta__btn">
                  Baca Terbaru
                </Link>
              )}
              <button
                type="button"
                className={`btn ${saved ? 'btn-primary' : 'btn-secondary'} kd-cta__btn`}
                onClick={handleBookmark}
                aria-pressed={saved}
              >
                <Icon name={saved ? 'bookmark-filled' : 'bookmark'} size={16} /> {saved ? 'Tersimpan' : 'Bookmark'}
              </button>
              {lastRead?.chapterSlug && lastRead.chapterSlug !== firstChapterSlug && lastRead.chapterSlug !== latestChapterSlug && (
                <Link to={`/komik/read/${lastRead.chapterSlug}`} state={{ komikSlug: slug }} className="btn btn-secondary kd-cta__btn" style={{ borderColor: 'var(--accent)' }}>
                  <Icon name="book" size={16} /> Lanjut {parseChapterNum(lastRead.chapterSlug) ? `Chapter ${parseChapterNum(lastRead.chapterSlug)}` : 'Chapter'}
                </Link>
              )}
            </div>
            {lastRead?.chapterSlug && (
              <div className="kd-continue" style={{ marginTop: 'var(--space-3)', display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="chip chip--accent" style={{ fontSize: '0.75rem' }}><Icon name="clock" size={12} /> Terakhir dibaca</span>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {lastRead.chapterTitle || lastRead.chapterSlug} {lastRead.totalImages ? `· ${lastRead.lastPageIndex ? `${lastRead.lastPageIndex + 1}/${lastRead.totalImages} hal` : `${lastRead.totalImages} hal`} ` : ''}{lastRead.scrollProgress ? `· ${Math.round(lastRead.scrollProgress)}%` : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {synopsis && (
        <section className="kd-synopsis">
          <h2 className="kd-section-title">Sinopsis</h2>
          <div className={`kd-synopsis__text${!showFullSynopsis ? ' kd-synopsis__text--clamped' : ''}`}>
            {synopsis}
          </div>
          {isLongSynopsis && (
            <button type="button" className="kd-synopsis__toggle" onClick={() => setSynopsisExpanded((v) => !v)}>
              {synopsisExpanded ? <><Icon name="chevron-up" size={16} /> Sembunyikan</> : <><Icon name="chevron-down" size={16} /> Baca Selengkapnya</>}
            </button>
          )}
        </section>
      )}

      <section className="kd-chapters" id="chapters">
        <div className="kd-chapters__topbar">
          <div className="kd-chapters__title-row">
            <h2 className="kd-section-title">Daftar Chapter</h2>
            <span className="kd-chapters__count num">{totalChaps}</span>
          </div>
          <div className="kd-chapters__controls">
            <button type="button" className="kd-chapters__sort-btn" onClick={() => setChaptersAsc((v) => !v)}
              aria-label="Urutkan chapter" aria-pressed={chaptersAsc}>
              <Icon name={chaptersAsc ? 'chevron-up' : 'chevron-down'} size={14} />
              {chaptersAsc ? ' Terlama dulu' : ' Terbaru dulu'}
            </button>
            <div className="kd-chapters__search">
              <input type="search" className="kd-chapters__search-input" placeholder="Cari chapter… (tekan S)"
                value={epSearch} onChange={(e) => setEpSearch(e.target.value)} aria-label="Cari chapter" />
            </div>
          </div>
        </div>

        {filteredChapters.length === 0 ? (
          <p className="kd-chapters__empty">
            {totalChaps === 0 ? 'Belum ada chapter tersedia.' : 'Tidak ada chapter yang cocok.'}
          </p>
        ) : (
          <ul className="kd-ch-grid">
            {filteredChapters.map((ch, idx) => {
              const isNew = idx < 3 && !chaptersAsc;
              const isLastRead = lastRead?.chapterSlug === ch.slug;
              return (
                <li key={ch.slug ?? idx} className="kd-ch-item">
                  <Link to={`/komik/read/${ch.slug}`} state={{ komikSlug: slug }} className={`kd-ch-btn${isLastRead ? ' kd-ch-btn--active' : ''}`} style={isLastRead ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : undefined}>
                    {ch.number && <span className="kd-ch-btn__num num">{ch.number}</span>}
                    <span className="kd-ch-btn__title">{ch.title}</span>
                    {isNew && <span className="kd-ch-btn__new chip chip--accent">baru</span>}
                    {ch.date && <span className="kd-ch-btn__date">{ch.date}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {filteredRekom.length > 0 && (
        <section className="kd-rekom">
          <h2 className="kd-section-title"><Icon name="sparkle" size={20} /> Rekomendasi Lainnya</h2>
          <div className="kd-rekom__grid">
            {filteredRekom.slice(0, 12).map((comic) => (
              <RekomCard key={comic.slug} comic={comic} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default KomikDetail;
