import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY = { items: [], page: 0, hasMore: false, loading: true, error: null };

/**
 * Accumulating paged list. Starts over whenever `fetchPage` changes identity,
 * so callers must memoize it. Answers from a superseded list are discarded, and
 * items already shown are never added twice.
 *
 * @param {(page: number, options: { signal: AbortSignal }) => Promise<{ items: Array, hasMore: boolean }>} fetchPage
 * @param {(item: Object) => string} getKey - unique identity of an item
 */
export const usePagedList = (fetchPage, getKey) => {
  const [state, setState] = useState(EMPTY);
  const controller = useRef(null);
  const busy = useRef(false);

  const load = useCallback(async (page) => {
    const { signal } = controller.current;
    busy.current = true;
    setState((s) => (page === 1 ? EMPTY : { ...s, loading: true, error: null }));
    try {
      const { items, hasMore } = await fetchPage(page, { signal });
      if (signal.aborted) return;
      setState((s) => {
        const base = page === 1 ? [] : s.items;
        const seen = new Set(base.map(getKey));
        const fresh = items.filter((it) => {
          const key = getKey(it);
          return !seen.has(key) && seen.add(key);
        });
        return { items: [...base, ...fresh], page, hasMore, loading: false, error: null };
      });
    } catch (err) {
      if (!signal.aborted) setState((s) => ({ ...s, loading: false, error: err?.message ?? String(err) }));
    } finally {
      if (!signal.aborted) busy.current = false;
    }
  }, [fetchPage, getKey]);

  useEffect(() => {
    const ctrl = new AbortController();
    controller.current = ctrl;
    load(1);
    return () => ctrl.abort();
  }, [load]);

  const loadNext = useCallback(() => { if (!busy.current) load(state.page + 1); }, [load, state.page]);

  return { ...state, loadNext, retry: loadNext };
};
