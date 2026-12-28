import { useCallback, useState } from 'react';
import { animeAPI } from '../services/api';
import DonghuaListPage from './DonghuaListPage';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

const DonghuaAZList = () => {
  const [letter, setLetter] = useState('a');

  const fetchPage = useCallback(async (page, options) => {
    const res = await animeAPI.getDonghuaAZList(letter, page, options);
    return { items: res?.donghua_list ?? [], hasMore: Boolean(res?.pagination?.has_next_page) };
  }, [letter]);

  return (
    <DonghuaListPage
      title="Donghua A-Z"
      subtitle="Jelajahi donghua berdasarkan abjad"
      fetchPage={fetchPage}
      emptyText={`Tidak ada donghua dengan huruf "${letter.toUpperCase()}".`}
    >
      <div className="az-letters">
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            className="az-letter-btn"
            aria-pressed={letter === l}
            aria-label={`Huruf ${l.toUpperCase()}`}
            onClick={() => setLetter(l)}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    </DonghuaListPage>
  );
};

export default DonghuaAZList;
