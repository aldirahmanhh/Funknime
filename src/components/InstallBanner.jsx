import { useState, useEffect } from 'react';
import Icon from './Icon';
import './InstallBanner.css';

/** Offers to install the site as an app; sits above the phone tab bar. */
const InstallBanner = ({ hidden }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem('pwa_banner_dismissed')) return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    if (window.navigator.standalone) return;

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setTimeout(() => setShow(true), 5000);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShow(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
    sessionStorage.setItem('pwa_banner_dismissed', '1');
  };

  if (!show || dismissed || hidden) return null;

  return (
    <div className="install-banner">
      <img
        src="/icon-192.png"
        alt=""
        width="40"
        height="40"
      />
      <div className="install-banner__text">
        <strong>Pasang MrFunk</strong>
        <span>Buka langsung dari layar utama</span>
      </div>
      <button type="button" onClick={handleInstall} className="btn btn--sm btn-primary">Pasang</button>
      <button type="button" onClick={handleDismiss} className="icon-btn" aria-label="Tutup">
        <Icon name="close" size={16} />
      </button>
    </div>
  );
};

export default InstallBanner;
