'use client';
import { btnOutline, input } from '@/lib/ui';
import { useState } from 'react';
import type { Auth } from '@/lib/request';

function Field({ id, label, value, onChange, secret, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; secret?: boolean; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 [&>label]:w-[84px] [&>label]:text-mut">
      <label htmlFor={id}>{label}</label>
      <div className="flex max-w-[420px] min-w-[200px] flex-1 gap-1 [&_input]:flex-1">
        <input id={id} className={`${input} font-mono text-xs`} type={secret && !show ? 'password' : 'text'} value={value} placeholder={placeholder} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
        {secret && <button type="button" className={btnOutline} aria-pressed={show} onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>}
      </div>
    </div>
  );
}

export default function AuthPanel({ auth, onChange }: { auth: Auth; onChange: (p: Partial<Auth>) => void }) {
  const hint = {
    none: 'This request is sent without credentials.',
    bearer: 'Adds the header Authorization: Bearer ••••',
    basic: 'Adds the header Authorization: Basic (base64 of username:password)',
    apikey: `Adds ${auth.keyName || 'the key'} as a ${auth.keyIn === 'header' ? 'header' : 'query parameter'}.`,
  }[auth.type];
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 [&>label]:w-[84px] [&>label]:text-mut">
        <label htmlFor="auth-type">Type</label>
        <select className={input} id="auth-type" value={auth.type} onChange={(e) => onChange({ type: e.target.value as Auth['type'] })}>
          <option value="none">No Auth</option><option value="bearer">Bearer Token</option><option value="basic">Basic Auth</option><option value="apikey">API Key</option>
        </select>
      </div>
      {auth.type === 'bearer' && <Field id="a-token" label="Token" secret value={auth.token} onChange={(token) => onChange({ token })} placeholder="eyJhbGciOi…" />}
      {auth.type === 'basic' && <>
        <Field id="a-user" label="Username" value={auth.username} onChange={(username) => onChange({ username })} />
        <Field id="a-pass" label="Password" secret value={auth.password} onChange={(password) => onChange({ password })} />
      </>}
      {auth.type === 'apikey' && <>
        <Field id="a-key" label="Key" value={auth.keyName} onChange={(keyName) => onChange({ keyName })} />
        <Field id="a-val" label="Value" secret value={auth.keyValue} onChange={(keyValue) => onChange({ keyValue })} />
        <div className="mb-2 flex flex-wrap items-center gap-2 [&>label]:w-[84px] [&>label]:text-mut">
          <label htmlFor="a-in">Add to</label>
          <select className={input} id="a-in" value={auth.keyIn} onChange={(e) => onChange({ keyIn: e.target.value as Auth['keyIn'] })}><option value="header">Header</option><option value="query">Query params</option></select>
        </div>
      </>}
      <p className="text-mut">{hint}{auth.type !== 'none' && ' It replaces a custom header of the same name.'}</p>
      <p className="text-mut">Credentials stay in this browser tab and aren’t saved.</p>
    </>
  );
}
