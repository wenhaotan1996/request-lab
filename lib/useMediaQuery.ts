'use client';
import { useCallback, useSyncExternalStore } from 'react';

/** Live media-query match. Reports false on the server and during hydration. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback((cb: () => void) => {
    const m = matchMedia(query);
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}
