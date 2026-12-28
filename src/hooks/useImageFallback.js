import { useState } from 'react';

/**
 * Walk through image sources as they fail.
 * @param {string[]} sources - tried in order
 * @returns {{ src: string|undefined, failed: boolean, onError: () => void, retry: () => void }}
 */
export const useImageFallback = (sources) => {
  const id = sources[0];
  const [state, setState] = useState({ id, index: 0 });
  // A new image starts over without waiting for an effect.
  const index = state.id === id ? state.index : 0;
  return {
    src: sources[index],
    failed: index >= sources.length,
    onError: () => setState({ id, index: index + 1 }),
    retry: () => setState({ id, index: 0 }),
  };
};
