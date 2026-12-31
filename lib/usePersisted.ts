'use client';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { needsWrite, parseRemote } from './persist';

type Options = {
  /** Pick up changes made in other tabs. Use for shared data, not for per-tab state like the open request. */
  sync?: boolean;
  /** Called after a change arrives from another tab. */
  onRemote?: () => void;
};

/** useState backed by localStorage. Starts with `initial` so server and client markup match, then loads the saved value. */
export function usePersisted<T>(key: string, initial: T, opts: Options = {}): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const onRemote = useRef(opts.onRemote);
  onRemote.current = opts.onRemote;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch { /* corrupt or unavailable storage: keep defaults */ }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      const next = JSON.stringify(value);
      if (needsWrite(localStorage.getItem(key), next)) localStorage.setItem(key, next);
    } catch { /* quota or private mode */ }
  }, [key, value, ready]);

  useEffect(() => {
    if (!opts.sync || !ready) return;
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea !== localStorage || e.key !== key) return;
      const r = parseRemote<T>(e.newValue, initial);
      if (!r) return;
      setValue(r.value);
      onRemote.current?.();
    };
    addEventListener('storage', onStorage);
    return () => removeEventListener('storage', onStorage);
    // `initial` is only the fallback when another tab clears the key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, opts.sync, ready]);

  return [value, setValue];
}
