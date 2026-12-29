import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { comicAPI } from '../services/api';
import { useImageFallback } from '../hooks/useImageFallback';
import { usePageMeta } from '../hooks/usePageMeta';
import { comicImageSources } from '../utils/comicImage';
import { komikHistory, parseChapterNum, saveReadingPosition } from '../utils/komikHistory';
import { markStarted } from '../utils/myList';
import { recordOpen } from '../utils/stats';
import Icon from './Icon';
import './KomikReader.css';

const MODE_KEY = 'mrfunk_reader_mode';
const readMode = () => {
  try { return localStorage.getItem(MODE_KEY) === 'horizontal' ? 'horizontal' : 'vertical'; } catch { return 'vertical'; }
};

const ReaderImage = ({ src, page, className, loading }) => {
  const image = useImageFallback(comicImageSources(src));
  const [loadedSrc, setLoadedSrc] = useState(null);

  if (image.failed) {
    return (
      <div className="kr-page-error" role="alert">
        <p>Halaman {page + 1} gagal dimuat.</p>
        <button type="button" className="btn btn--sm" onClick={image.retry}>
          <Icon name="refresh" size={14} /> Coba lagi
        </button>
      </div>
    );
  }
  return (
    <img
      alt={`Halaman ${page + 1}`}
      className={`${className}${loadedSrc === image.src ? '' : ' kr-page--pending'}`}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      src={image.src}
      onLoad={() => setLoadedSrc(image.src)}
      onError={image.onError}
    />
  );
};

const VerticalPages = ({ images, page, onPage }) => {
  const container = useRef(null);
  const [startPage] = useState(page);

  // Restore first, observe second: otherwise the observer would report page 1
  // before the jump and overwrite the saved position.
  useLayoutEffect(() => {
    const root = container.current;
    if (startPage > 0) root.children[startPage]?.scrollIntoView();
    // The page crossing the middle of the screen is the one being read.
    const observer = new IntersectionObserver((entries) => {
      const current = entries.find((e) => e.isIntersecting);
      if (current) onPage(Number(current.target.dataset.page));
    }, { rootMargin: '-50% 0px -50% 0px' });
    for (const el of root.children) observer.observe(el);
    return () => observer.disconnect();
  }, [startPage, onPage]);

  return (
    <div className="kr-vertical" ref={container}>
      {images.map((src, idx) => (
        <div key={src} className="kr-vertical__page" data-page={idx}>
          <ReaderImage src={src} page={idx} className="kr-page" loading={Math.abs(idx - startPage) < 2 ? 'eager' : 'lazy'} />
          <span className="kr-vertical__label" aria-hidden="true">{idx + 1}</span>
        </div>
      ))}
    </div>
  );
};

const HorizontalPages = ({ images, page, onPage, onPrevChapter, onNextChapter }) => {
  const last = images.length - 1;
  const goPrev = page > 0 ? () => onPage(page - 1) : onPrevChapter;
  const goNext = page < last ? () => onPage(page + 1) : onNextChapter;

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') goPrev?.();
      else if (e.key === 'ArrowRight' || e.key === 'd') goNext?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Warm up the next two pages so turning them is instant.
  useEffect(() => {
    images.slice(page + 1, page + 3).forEach((src) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = src;
    });
  }, [images, page]);

  return (
    <div className="kr-horizontal">
      <div className="kr-horizontal__viewport">
        <button type="button" className="kr-horizontal__nav kr-horizontal__nav--prev"
          onClick={goPrev ?? undefined} disabled={!goPrev} aria-label={page > 0 ? 'Halaman sebelumnya' : 'Chapter sebelumnya'}>
          <Icon name="chevron-left" size={20} />
        </button>
        <ReaderImage key={images[page]} src={images[page]} page={page} className="kr-page kr-page--single" loading="eager" />
        <button type="button" className="kr-horizontal__nav kr-horizontal__nav--next"
          onClick={goNext ?? undefined} disabled={!goNext} aria-label={page < last ? 'Halaman berikutnya' : 'Chapter berikutnya'}>
          <Icon name="chevron-right" size={20} />
        </button>
      </div>
      <p className="kr-horizontal__hint">Tombol panah atau A/D untuk pindah halaman</p>
    </div>
  );
};

const Chapter = ({ chapterSlug, komikSlug, chapter, komik }) => {
  const navigate = useNavigate();
  const { images, navigation } = chapter;
  const [mode, setMode] = useState(readMode);
  const [page, setPage] = useState(() => {
    const saved = komikHistory.find(komikSlug);
    return saved?.chapterSlug === chapterSlug ? Math.min(saved.lastPageIndex ?? 0, images.length - 1) : 0;
  });

  const chapterTitle = chapter.title || chapterSlug;
  const komikTitle = komik?.title || chapterTitle.replace(/\s*chapter\s.*$/i, '');
  const poster = komik?.cover;
  const number = parseChapterNum(chapterSlug)?.replace('-', '.') ?? '?';
  usePageMeta({ title: `Baca ${chapterTitle} Bahasa Indonesia`, image: poster });

  useEffect(() => {
    saveReadingPosition({
      komikSlug, chapterSlug, chapterTitle, nextChapterSlug: navigation.next, page, totalImages: images.length, komikTitle, poster,
    });
  }, [komikSlug, chapterSlug, chapterTitle, navigation.next, page, images.length, komikTitle, poster]);

  const changeMode = (next) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* storage unavailable: preference lasts this visit */ }
  };

  const goTo = useCallback(
    (slug) => navigate(`/komik/read/${slug}`, { state: { komikSlug } }),
    [navigate, komikSlug],
  );
  const onPrevChapter = useMemo(() => (navigation.prev ? () => goTo(navigation.prev) : null), [navigation.prev, goTo]);
  const onNextChapter = useMemo(() => (navigation.next ? () => goTo(navigation.next) : null), [navigation.next, goTo]);

  return (
    <div className="kr">
      <header className="kr-topbar">
        <div className="kr-topbar__info">
          <Link to={`/komik/${komikSlug}`} className="icon-btn" aria-label={`Kembali ke ${komikTitle}`}><Icon name="arrow-left" /></Link>
          <h1 className="kr-topbar__title">{komikTitle} <span>Chapter {number}</span></h1>
          <div className="kr-topbar__controls">
            {komik?.chapters.length > 1 && (
              <select
                className="kr-chapter-select"
                aria-label="Pilih chapter"
                value={chapterSlug}
                onChange={(e) => goTo(e.target.value)}
              >
                {!komik.chapters.some((ch) => ch.slug === chapterSlug) && <option value={chapterSlug}>Chapter {number}</option>}
                {komik.chapters.map((ch) => <option key={ch.slug} value={ch.slug}>{ch.title}</option>)}
              </select>
            )}
            <div className="kr-mode-toggle" role="group" aria-label="Mode baca">
              <button type="button" className={`kr-mode-btn${mode === 'vertical' ? ' kr-mode-btn--active' : ''}`}
                onClick={() => changeMode('vertical')} aria-pressed={mode === 'vertical'}>
                <Icon name="layers" size={14} /> Gulir
              </button>
              <button type="button" className={`kr-mode-btn${mode === 'horizontal' ? ' kr-mode-btn--active' : ''}`}
                onClick={() => changeMode('horizontal')} aria-pressed={mode === 'horizontal'}>
                <Icon name="grid" size={14} /> Halaman
              </button>
            </div>
          </div>
        </div>
        <div className="kr-topbar__progress">
          <div className="kr-progress-bar" aria-hidden="true">
            <div className="kr-progress-bar__fill" style={{ transform: `scaleX(${(page + 1) / images.length})` }} />
          </div>
          <span className="kr-progress-bar__label">{page + 1} / {images.length}</span>
        </div>
      </header>

      <div className={`kr-reader${mode === 'horizontal' ? ' kr-reader--horizontal' : ''}`}>
        {mode === 'vertical' ? (
          <VerticalPages images={images} page={page} onPage={setPage} />
        ) : (
          <HorizontalPages images={images} page={page} onPage={setPage} onPrevChapter={onPrevChapter} onNextChapter={onNextChapter} />
        )}
      </div>

      <nav className="kr-nav" aria-label="Navigasi chapter">
        <button type="button" className="btn btn--lg" onClick={onPrevChapter ?? undefined} disabled={!onPrevChapter}>
          <Icon name="arrow-left" size={18} /> Sebelumnya
        </button>
        <Link to={`/komik/${komikSlug}`} className="btn btn--lg">
          <Icon name="list" size={18} /> Daftar chapter
        </Link>
        <button type="button" className="btn btn--lg btn-primary" onClick={onNextChapter ?? undefined} disabled={!onNextChapter}>
          Berikutnya <Icon name="arrow-right" size={18} />
        </button>
      </nav>
      {!onNextChapter && <p className="kr-nav__info">Ini chapter terbaru.</p>}
    </div>
  );
};

const KomikReader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Westmanga-era links carry a suffix the current provider does not use.
  const chapterSlug = useParams().chapterSlug.replace(/-bahasa-indonesia$/i, '');
  const komikSlug = location.state?.komikSlug ?? chapterSlug.replace(/-chapter-.*$/i, '');
  const [result, setResult] = useState(null);
  const [komik, setKomik] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    comicAPI.getComicChapter(chapterSlug, { signal: ctrl.signal }).then(
      (chapter) => {
        if (ctrl.signal.aborted) return;
        if (chapter.images.length > 0) {
          if (komikHistory.find(komikSlug)?.chapterSlug !== chapterSlug) recordOpen('komik');
          markStarted('komik', komikSlug);
        }
        setResult({ chapterSlug, chapter });
      },
      (err) => { if (err?.name !== 'AbortError') setResult({ chapterSlug, error: err?.message ?? 'Gagal memuat chapter' }); },
    );
    return () => ctrl.abort();
  }, [chapterSlug, komikSlug, attempt]);

  // Title, cover and chapter list for history and the picker. Reading works
  // without them, so a failure is ignored.
  useEffect(() => {
    const ctrl = new AbortController();
    comicAPI.getComicDetail(komikSlug, { signal: ctrl.signal }).then((detail) => setKomik({ komikSlug, detail }), () => {});
    return () => ctrl.abort();
  }, [komikSlug]);

  if (result?.chapterSlug !== chapterSlug) {
    return (
      <div className="loading-container" role="status">
        <div className="spinner" aria-hidden="true" />
        <p>Memuat chapter...</p>
      </div>
    );
  }

  if (!result.chapter?.images.length) {
    return (
      <div className="error-container main-container" role="alert">
        <div className="error-icon" aria-hidden="true"><Icon name="book" size={28} /></div>
        <h2>Chapter tidak bisa dimuat</h2>
        <p className="error-hint">{result.error ?? 'Chapter ini belum punya gambar.'}</p>
        <div className="error-actions">
          <button type="button" className="btn btn-primary" onClick={() => { setResult(null); setAttempt((n) => n + 1); }}>
            <Icon name="refresh" size={16} /> Coba lagi
          </button>
          <Link to={`/komik/${komikSlug}`} className="btn">Daftar chapter</Link>
          <button type="button" className="btn" onClick={() => navigate(-1)}>Kembali</button>
        </div>
      </div>
    );
  }

  return (
    <Chapter
      key={chapterSlug}
      chapterSlug={chapterSlug}
      komikSlug={komikSlug}
      chapter={result.chapter}
      komik={komik?.komikSlug === komikSlug ? komik.detail : null}
    />
  );
};

export default KomikReader;
