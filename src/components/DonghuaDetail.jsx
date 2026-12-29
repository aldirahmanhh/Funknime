import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserData } from '../hooks/useUserData';
import { animeAPI } from '../services/api';
import { latestDonghuaEpisode } from '../services/newEpisodes';
import { donghuaEpisodeItems, resumeItem, withHistory } from '../utils/episodeItems';
import { markSeen } from '../utils/myList';
import { scoreText, statusText } from '../utils/titles';
import { donghuaHistory } from '../utils/watchHistory';
import AnimeCard from './AnimeCard';
import EpisodeList from './EpisodeList';
import ErrorPage from './ErrorPage';
import Icon from './Icon';
import ListButton from './ListButton';
import Rail from './Rail';
import TitleHero, { TitleHeroSkeleton } from './TitleHero';

const Detail = ({ slug, donghua }) => {
  const history = useUserData(donghuaHistory.getHistory);
  const items = donghuaEpisodeItems(donghua);
  const latest = latestDonghuaEpisode(donghua);
  const resume = resumeItem('donghua', history, slug);
  const first = items[0];
  const { title, poster } = donghua;

  usePageMeta({ title: `Nonton Donghua ${title}`, description: donghua.synopsis, image: poster });
  useEffect(() => { markSeen('donghua', slug, latest); }, [slug, latest]);

  const count = donghua.episodes_count ?? items.length;
  const similar = (donghua.recommendations ?? []).filter((d) => d.slug && d.slug !== slug);
  return (
    <>
      <TitleHero
        kind="donghua"
        slug={slug}
        title={title}
        altTitle={donghua.alter_title}
        poster={poster}
        score={scoreText(donghua.rating)}
        facts={[donghua.type, statusText(donghua.status), count && `${count} episode`, donghua.duration, donghua.released ?? donghua.released_on, donghua.studio]}
        genres={(donghua.genres ?? []).map((g) => ({ title: g.name ?? g, to: g.slug && `/donghua-genre/${g.slug}` }))}
        synopsis={donghua.synopsis}
        note={items.length === 0 ? 'Belum ada episode yang bisa ditonton.' : null}
        actions={(
          <>
            {resume
              ? <Link to={resume.to} className="btn btn-primary btn--lg"><Icon name="play" /> Lanjut {resume.label}</Link>
              : first && <Link to={first.to} state={{ title }} className="btn btn-primary btn--lg"><Icon name="play" /> Tonton Episode {first.number ?? 1}</Link>}
            <ListButton kind="donghua" size="btn--lg" entry={{ id: slug, title, poster, latest }} />
          </>
        )}
      />
      <div className="main-container">
        {items.length > 0 && <EpisodeList items={withHistory(items, history)} currentId={resume?.id} linkState={{ title }} />}
        {similar.length > 0 && (
          <Rail title="Mirip dengan ini">
            {similar.map((d) => <AnimeCard key={d.slug} anime={{ ...d, provider: 'donghua' }} />)}
          </Rail>
        )}
      </div>
    </>
  );
};

const DonghuaDetail = () => {
  const { slug } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    animeAPI.getDonghuaDetail(slug, { signal: ctrl.signal }).then(
      (res) => { if (!ctrl.signal.aborted) setResult({ slug, attempt, donghua: res?.data ?? res }); },
      (err) => { if (!ctrl.signal.aborted) setResult({ slug, attempt, error: err.message }); },
    );
    return () => ctrl.abort();
  }, [slug, attempt]);

  if (result?.slug !== slug || result.attempt !== attempt) return <TitleHeroSkeleton />;
  if (!result.donghua?.title) {
    return (
      <ErrorPage
        title="Donghua gagal dimuat"
        message={result.error ?? 'Donghua ini tidak ditemukan. Alamatnya mungkin sudah berubah.'}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }
  return <Detail key={slug} slug={slug} donghua={result.donghua} />;
};

export default DonghuaDetail;
