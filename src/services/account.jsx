/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { subscribe } from '../utils/storage';
import { applySnapshot, readSnapshot } from '../utils/userData';

/**
 * Discord account and cloud sync. `status` is 'loading', 'off' (the owner has
 * not configured login, so the UI hides it), 'guest' or 'user'.
 */
const AccountContext = createContext(null);

// Playback saves progress every five seconds; the cloud copy can lag behind.
const SYNC_DELAY_MS = 30_000;

export const loginUrl = (next) => `/api/auth/login?next=${encodeURIComponent(next)}`;

const request = async (path, options) => {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error(`Status ${res.status}`);
  return res.json();
};

export const AccountProvider = ({ children }) => {
  const [account, setAccount] = useState({ status: 'loading', user: null, sync: false });
  const [syncState, setSyncState] = useState({ busy: false, at: null, error: false });
  const applying = useRef(false);

  useEffect(() => {
    let mounted = true;
    request('/api/auth/me').then(
      ({ configured, sync, user }) => {
        if (mounted) setAccount({ status: user ? 'user' : configured ? 'guest' : 'off', user, sync });
      },
      () => { if (mounted) setAccount({ status: 'off', user: null, sync: false }); },
    );
    return () => { mounted = false; };
  }, []);

  const syncNow = useCallback(async () => {
    setSyncState((s) => ({ ...s, busy: true }));
    try {
      const merged = await request('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(readSnapshot()),
      });
      applying.current = true;
      applySnapshot(merged);
      setSyncState({ busy: false, at: Date.now(), error: false });
    } catch {
      setSyncState((s) => ({ ...s, busy: false, error: true }));
    } finally {
      applying.current = false;
    }
  }, []);

  const active = account.status === 'user' && account.sync;
  useEffect(() => {
    if (!active) return undefined;
    let timer = setTimeout(() => { timer = null; syncNow(); }, 0);
    const unsubscribe = subscribe(() => {
      if (applying.current || timer) return;
      timer = setTimeout(() => { timer = null; syncNow(); }, SYNC_DELAY_MS);
    });
    return () => { unsubscribe(); clearTimeout(timer); };
  }, [active, syncNow]);

  const logout = useCallback(async () => {
    await request('/api/auth/logout', { method: 'POST' });
    setAccount((a) => ({ ...a, status: 'guest', user: null }));
  }, []);

  const deleteCloudData = useCallback(async () => {
    await request('/api/sync', { method: 'DELETE' });
    await logout();
  }, [logout]);

  const value = useMemo(
    () => ({ ...account, syncState, syncNow, logout, deleteCloudData }),
    [account, syncState, syncNow, logout, deleteCloudData],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
};

export const useAccount = () => useContext(AccountContext);
