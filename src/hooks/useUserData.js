import { useMemo, useSyncExternalStore } from 'react';
import { getVersion, subscribe } from '../utils/storage';

/**
 * Read the visitor's stored data and re-render when any of it changes.
 * `read` must be a stable function; it may ignore its argument, the data version.
 */
export const useUserData = (read) => {
  const version = useSyncExternalStore(subscribe, getVersion);
  return useMemo(() => read(version), [read, version]);
};
