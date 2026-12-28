import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserData } from '../hooks/useUserData';
import { comicAPI } from '../services/api';
import { latestChapter } from '../services/newEpisodes';
import { comicImageSources, sizedCover } from '../utils/comicImage';
import { buildContinueList } from '../utils/continueList';
import { numberLabel } from '../utils/episodeItems';
import { komikHistory } from '../utils/komikHistory';
import { markSeen } from '../utils/myList';
import { scoreText, statusText } from '../utils/titles';
import ComicCard from './ComicCard';
import EpisodeList from './EpisodeList';
import Icon from './Icon';
import ListButton from './ListButton';
import Rail from './Rail';
import TitleHero, { TitleHeroSkeleton } from './TitleHero';

/** Comics sharing the first genre; the site-wide picks when it has none. */
const useSimilar = (slug, genre) => {
  const [comics, setComics] = useState([]);
  useEffect(() => {
    const ctrl = new AbortController();
    const options = { signal: ctrl.signal };
    (genre ? comicAPI.getComicByGenre(genre, 1, options) : comicAPI.getComicRecommendations(options)).then(
      (res) => setComics(res.items.filter((c) => c.slug !== slug)),
      () => {}, // the shelf stays hidden
    );
    return () => ctrl.abort();
  }, [slug, genre]);
  return comics;
};

const Detail = ({ slug, comic }) => {
  const { title, cover, chapters } = comic;
  const latest = latestChapter(comic);
  const similar = useSimilar(slug, comic.genres[0]?.slug);
  const read = useCallback(() => komikHistory.find(slug), [slug]);
  const last = useUserData(read);
  const resume = last && buildContinueList({ komik: [last] })[0];
  const linkState = useMemo(() => ({ komikSlug: slug }), [slug]);

  usePageMeta({ title: `Baca ${title} Bahasa Indonesia`, description: comic.synopsis, image: cover });
  useEffect(() => { markSeen('komik', slug, latest); }, [slug, latest]);

  // The provider lists chapters newest first.
  const items = useMemo(() => chapters.map((ch) => ({
    id: ch.slug,
    number: numberLabel(ch.number),
    title: ch.title,
    date: ch.date,
    to: `/komik/read/${ch.slug}`,
  })).reverse(), [chapters]);
  const first = items[0];

  return (
    <>
      <TitleHero
        kind="komik"
        title={title}
        altTitle={comic.otherTitle}
        poster={cover}
        art={comicImageSources(sizedCover(cover, 320))[0]}
        score={scoreText(comic.rating)}
        facts={[comic.type, statusText(comic.status), chapters.length > 0 && `${chapters.length} chapter`, comic.author, comic.artist !== comic.author && comic.artist, comic.release, comic.reader]}
        genres={comic.genres.map((g) => ({ title: g.title, to: `/komik/genres?genre=${g.slug}` }))}
        synopsis={comic.synopsis}
        note={items.length === 0 ? 'Belum ada chapter yang bisa dibaca.' : null}
        actions={(
          <>
            {resume
              ? <Link to={resume.to} state={linkState} className="btn btn-primary btn--lg"><Icon name="book" /> Lanjut {resume.label}</Link>
              : first && <Link to={first.to} state={linkState} className="btn btn-primary btn--lg"><Icon name="book" /> Baca dari awal</Link>}
            {items.length > 1 && <Link to={items.at(-1).to} state={linkState} className="btn btn--lg">Chapter terbaru</Link>}
            <ListButton kind="komik" size="btn--lg" entry={{ id: slug, title, poster: cover, latest }} />
          </>
        )}
      />
      <div className="main-container">
        {items.length > 0 && <EpisodeList unit="Chapter" items={items} currentId={last?.chapterSlug} linkState={linkState} />}
        {similar.length > 0 && (
          <Rail title="Mirip dengan ini">
            {similar.slice(0, 20).map((c) => <ComicCard key={c.slug} comic={c} />)}
          </Rail>
        )}
      </div>
    </>
  );
};

const KomikDetail = () => {
  const { slug } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    comicAPI.getComicDetail(slug, { signal: ctrl.signal }).then(
      (comic) => { if (!ctrl.signal.aborted) setResult({ slug, attempt, comic }); },
      (err) => { if (!ctrl.signal.aborted) setResult({ slug, attempt, error: err.message }); },
    );
    return () => ctrl.abort();
  }, [slug, attempt]);

  if (result?.slug !== slug || result.attempt !== attempt) return <TitleHeroSkeleton />;
  if (result.error) {
    return (
      <div className="error-container main-container" role="alert">
        <div className="error-icon" aria-hidden="true"><Icon name="alert" size={28} /></div>
        <h1>Komik gagal dimuat</h1>
        <p className="error-hint">{result.error}</p>
        <p className="error-hint">Alamat komik bisa berubah saat sumber data berganti. Coba cari judulnya.</p>
        <div className="error-actions">
          <Link to={`/komik?q=${encodeURIComponent(slug.replace(/-/g, ' '))}`} className="btn btn-primary">Cari judul ini</Link>
          <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button>
        </div>
      </div>
    );
  }
  return <Detail key={slug} slug={slug} comic={result.comic} />;
};

export default KomikDetail;
