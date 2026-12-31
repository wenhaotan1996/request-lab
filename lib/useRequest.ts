'use client';
import { useCallback, useRef, useState } from 'react';
import type { Draft, Result } from './request';
import { executeRequest } from './execute';

export type SendOptions = { timeoutMs?: number };

export function useRequest() {
  const [result, setResult] = useState<Result>({ kind: 'idle' });
  const ctl = useRef<AbortController | null>(null);

  const send = useCallback(async (d: Draft, opts: SendOptions = {}) => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setResult({ kind: 'loading' });
    const r = await executeRequest(d, { ...opts, signal: c.signal });
    if (ctl.current === c) setResult(r); // a newer send replaced this one
  }, []);

  const cancel = useCallback(() => ctl.current?.abort(), []);
  const fail = useCallback((title: string, detail: string) => setResult({ kind: 'error', title, detail }), []);
  const clear = useCallback(() => setResult({ kind: 'idle' }), []);
  return { result, send, cancel, clear, fail };
}
