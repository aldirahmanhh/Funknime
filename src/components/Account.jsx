import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUserData } from '../hooks/useUserData';
import { loginUrl, useAccount } from '../services/account';
import { DAY_NAMES } from '../utils/days';
import { dayKey, getStats, summarizeStats } from '../utils/stats';
import { createBackup, restoreBackup } from '../utils/userData';
import Icon from './Icon';
import './Account.css';

const readStats = () => summarizeStats(getStats());

const duration = (seconds) => {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} menit`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} jam ${minutes % 60} menit` : `${minutes / 60} jam`;
};

const Stats = () => {
  const { totalSeconds, week, streak, opens } = useUserData(readStats);
  const longest = Math.max(...week.map((d) => d.seconds), 1);
  return (
    <section className="panel stats" aria-labelledby="stats-title">
      <h2 id="stats-title" className="section-title">Statistik tontonan</h2>
      <p className="stats__total">{duration(totalSeconds)}</p>
      <dl className="stats__facts">
        <div><dt>Hari berturut-turut</dt><dd>{streak}</dd></div>
        <div><dt>Episode anime</dt><dd>{opens.anime}</dd></div>
        <div><dt>Episode donghua</dt><dd>{opens.donghua}</dd></div>
        <div><dt>Chapter komik</dt><dd>{opens.komik}</dd></div>
      </dl>
      <ol className="stats__week" aria-label="Tujuh hari terakhir">
        {week.map(({ date, seconds }) => (
          <li key={dayKey(date)} title={duration(seconds)}>
            <span className="stats__track"><span className="stats__bar" style={{ transform: `scaleY(${seconds / longest})` }} /></span>
            <span aria-hidden="true">{DAY_NAMES[date.getDay()].slice(0, 3)}</span>
            <span className="visually-hidden">{DAY_NAMES[date.getDay()]}: {duration(seconds)}</span>
          </li>
        ))}
      </ol>
      <p className="panel__note">Waktu tonton hanya terhitung di server yang melaporkan posisi videonya, jadi angka aslinya bisa lebih besar.</p>
    </section>
  );
};

const Backup = () => {
  const input = useRef(null);
  const [message, setMessage] = useState(null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([createBackup()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mrfunk-${dayKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage({ text: 'File cadangan sudah diunduh.' });
  };
  const restore = async (e) => {
    const [file] = e.target.files;
    e.target.value = ''; // the same file can be chosen again
    if (!file) return;
    try {
      restoreBackup(await file.text());
      setMessage({ text: 'Data dari file sudah digabungkan dengan data di sini.' });
    } catch (err) {
      setMessage({ text: err.message, error: true });
    }
  };

  return (
    <section className="panel" aria-labelledby="backup-title">
      <h2 id="backup-title" className="section-title">Cadangan data</h2>
      <p>Simpan daftar, riwayat, dan statistikmu ke file. Memulihkan file menggabungkan isinya, tidak menimpa data yang lebih baru.</p>
      <div className="panel__actions">
        <button type="button" className="btn" onClick={download}><Icon name="download" size={18} /> Unduh cadangan</button>
        <button type="button" className="btn" onClick={() => input.current.click()}><Icon name="upload" size={18} /> Pulihkan dari file</button>
        <input ref={input} type="file" accept="application/json,.json" onChange={restore} hidden aria-label="File cadangan" />
      </div>
      {message && <p className={message.error ? 'panel__error' : 'panel__ok'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </section>
  );
};

const syncText = ({ busy, at, error }) => {
  if (busy) return 'Menyinkronkan...';
  if (error) return 'Sinkronisasi terakhir gagal. Datamu tetap aman di perangkat ini.';
  return at ? `Tersinkron pukul ${new Date(at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}.` : 'Belum tersinkron.';
};

const Discord = () => {
  const { status, user, sync, syncState, syncNow, logout, deleteCloudData } = useAccount();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState(null);
  if (status === 'off' || status === 'loading') return null;

  const run = (action, failure) => async () => {
    setError(null);
    try { await action(); } catch { setError(failure); }
  };
  const erase = () => {
    if (window.confirm('Hapus data yang tersimpan di server dan keluar? Data di perangkat ini tetap ada.')) {
      run(deleteCloudData, 'Data di server gagal dihapus. Coba lagi.')();
    }
  };

  if (!user) {
    return (
      <section className="panel" aria-labelledby="login-title">
        <h2 id="login-title" className="section-title">Akun Discord</h2>
        <p>{sync ? 'Masuk supaya daftar, riwayat, dan statistikmu sama di semua perangkat.' : 'Masuk dengan akun Discord-mu.'} Kami hanya membaca nama dan foto profil.</p>
        {searchParams.get('login') === 'gagal' && <p className="panel__error" role="alert">Login dibatalkan atau gagal. Coba lagi.</p>}
        <div className="panel__actions">
          <a href={loginUrl('/akun')} className="btn btn-primary"><Icon name="discord" size={20} /> Masuk dengan Discord</a>
        </div>
      </section>
    );
  }
  return (
    <section className="panel" aria-labelledby="login-title">
      <div className="account__user">
        {user.avatar && <img src={user.avatar} alt="" width="56" height="56" referrerPolicy="no-referrer" />}
        <div>
          <h2 id="login-title" className="section-title">{user.name}</h2>
          <p role="status">{sync ? syncText(syncState) : 'Masuk lewat Discord. Data tersimpan di perangkat ini saja.'}</p>
        </div>
      </div>
      {error && <p className="panel__error" role="alert">{error}</p>}
      <div className="panel__actions">
        {sync && <button type="button" className="btn" onClick={syncNow} disabled={syncState.busy}><Icon name="refresh" size={18} /> Sinkronkan sekarang</button>}
        <button type="button" className="btn" onClick={run(logout, 'Gagal keluar. Coba lagi.')}>Keluar</button>
        {sync && <button type="button" className="btn btn-ghost" onClick={erase}>Hapus data di server</button>}
      </div>
    </section>
  );
};

const Account = () => (
  <div className="main-container account">
    <header className="page-header">
      <h1>Akun dan data</h1>
    </header>
    <div className="account__grid">
      <Stats />
      <div className="account__side"><Discord /><Backup /></div>
    </div>
  </div>
);

export default Account;
