/**
 * Page through several providers as if they were one list.
 *
 * Each source is `(page) => Promise<{ data: { animeList }, pagination }>`. A
 * source stops being asked once it reports no next page (or fails), so a
 * provider with a single page is not re-appended to every later page.
 *
 * @param {Array<(page: number) => Promise<Object>>} sources
 * @param {(...lists: Array<Array>) => Array} merge - receives one list per source
 * @returns {(page: number) => Promise<{ items: Array, hasMore: boolean }>}
 */
export const createMergedPager = (sources, merge) => {
  let finished = new Set();

  return async (page) => {
    if (page === 1) finished = new Set();
    const errors = [];
    let answered = 0;

    const lists = await Promise.all(sources.map(async (source, i) => {
      if (finished.has(i)) return [];
      try {
        const res = await source(page);
        answered++;
        if (!res?.pagination?.hasNextPage) finished.add(i);
        return res?.data?.animeList ?? [];
      } catch (err) {
        errors.push({ i, err });
        return [];
      }
    }));

    // Every remaining provider failed: surface it and keep them retryable.
    if (answered === 0 && errors.length > 0) throw errors[0].err;
    errors.forEach(({ i }) => finished.add(i));
    return { items: merge(...lists), hasMore: finished.size < sources.length };
  };
};
