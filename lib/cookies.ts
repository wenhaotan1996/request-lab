export type Cookie = { name: string; value: string; domain: string; path: string; expires: string; flags: string[] };

/** Parses one Set-Cookie header value. */
export function parseSetCookie(header: string): Cookie {
  const [pair, ...attrs] = header.split(';').map((s) => s.trim());
  const i = pair.indexOf('=');
  const c: Cookie = { name: i >= 0 ? pair.slice(0, i) : pair, value: i >= 0 ? pair.slice(i + 1) : '', domain: '', path: '', expires: '', flags: [] };
  for (const a of attrs) {
    const [k, ...rest] = a.split('=');
    const key = k.toLowerCase();
    const val = rest.join('=');
    if (key === 'domain') c.domain = val;
    else if (key === 'path') c.path = val;
    else if (key === 'expires') c.expires = val;
    else if (key === 'max-age') c.expires = `in ${val} s`;
    else if (key === 'secure') c.flags.push('Secure');
    else if (key === 'httponly') c.flags.push('HttpOnly');
    else if (key === 'samesite') c.flags.push(`SameSite=${val}`);
  }
  return c;
}
