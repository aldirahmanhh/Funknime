import { useCallback, useState } from 'react';
import { animeAPI } from '../services/api';
import DonghuaListPage from './DonghuaListPage';
import LetterPicker from './LetterPicker';

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

const DonghuaAZList = () => {
  const [letter, setLetter] = useState('A');

  const fetchPage = useCallback(async (page, options) => {
    const res = await animeAPI.getDonghuaAZList(letter.toLowerCase(), page, options);
    return { items: res?.donghua_list ?? [], hasMore: Boolean(res?.pagination?.has_next_page) };
  }, [letter]);

  return (
    <DonghuaListPage title="Donghua A–Z" fetchPage={fetchPage} emptyText={`Tidak ada donghua dengan huruf ${letter}.`}>
      <LetterPicker letters={LETTERS} value={letter} onChange={setLetter} />
    </DonghuaListPage>
  );
};

export default DonghuaAZList;
