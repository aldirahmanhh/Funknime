import { useCallback, useState } from 'react';
import { useUserData } from '../hooks/useUserData';
import { getListEntry, removeFromList, saveToList, STATUSES, statusLabel } from '../utils/myList';
import Icon from './Icon';
import './ListButton.css';

const REMOVE = 'remove';

/**
 * Adds a title to the visitor's list, then turns into its status picker.
 * `entry`: { id, title, poster, latest? }
 */
const ListButton = ({ kind, entry, size = '' }) => {
  const read = useCallback(() => getListEntry(kind, entry.id), [kind, entry.id]);
  const saved = useUserData(read);
  // The button is replaced by the picker: keep keyboard focus in place.
  const [justAdded, setJustAdded] = useState(false);

  if (!saved) {
    return (
      <button type="button" className={`btn ${size}`} onClick={() => { saveToList(kind, entry, 'plan'); setJustAdded(true); }}>
        <Icon name="plus" size={18} /> Daftar Saya
      </button>
    );
  }

  const change = (e) => {
    if (e.target.value === REMOVE) removeFromList(kind, entry.id);
    else saveToList(kind, entry, e.target.value);
  };
  return (
    <span className={`list-picker btn ${size}`}>
      <Icon name="check" size={18} />
      <select value={saved.status} onChange={change} aria-label={`Status ${entry.title} di daftarmu`} autoFocus={justAdded}>
        {STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status, kind)}</option>)}
        <option value={REMOVE}>Hapus dari daftar</option>
      </select>
      <Icon name="chevron-down" size={16} />
    </span>
  );
};

export default ListButton;
