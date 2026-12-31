import { describe, expect, it } from 'vitest';
import { applyAuth, buildUrl, defaultAuth, fmtMs, fmtSize } from './request';

const row = (k: string, v: string, on = true) => ({ on, k, v, d: '' });

describe('buildUrl', () => {
  it('accepts http and https only', () => {
    expect(buildUrl('https://a.test/x', [])?.href).toBe('https://a.test/x');
    expect(buildUrl('ftp://a.test', [])).toBeNull();
    expect(buildUrl('not a url', [])).toBeNull();
    expect(buildUrl('{{baseUrl}}/x', [])).toBeNull();
  });
  it('adds enabled params that are missing, without re-encoding text already in the URL', () => {
    expect(buildUrl('https://a.test/x?q=a%20b', [row('q', 'a b')])?.search).toBe('?q=a%20b');
    expect(buildUrl('https://a.test/x', [row('n', '1'), row('off', '2', false)])?.search).toBe('?n=1');
  });
});

describe('applyAuth', () => {
  const url = () => new URL('https://a.test/x');
  it('sets Bearer and Basic headers, encoding Basic as UTF-8', () => {
    const h = new Headers();
    applyAuth(h, url(), { ...defaultAuth, type: 'bearer', token: 't' });
    expect(h.get('Authorization')).toBe('Bearer t');
    applyAuth(h, url(), { ...defaultAuth, type: 'basic', username: 'josé', password: 'p' });
    expect(h.get('Authorization')).toBe(`Basic ${Buffer.from('josé:p').toString('base64')}`);
  });
  it('puts an API key in a header or the query string', () => {
    const h = new Headers(); const u = url();
    applyAuth(h, u, { ...defaultAuth, type: 'apikey', keyName: 'X-Key', keyValue: 'v', keyIn: 'header' });
    expect(h.get('X-Key')).toBe('v');
    applyAuth(h, u, { ...defaultAuth, type: 'apikey', keyName: 'key', keyValue: 'v', keyIn: 'query' });
    expect(u.search).toBe('?key=v');
  });
  it('does nothing without credentials', () => { const h = new Headers(); applyAuth(h, url(), { ...defaultAuth, type: 'bearer' }); expect([...h.keys()]).toEqual([]); });
});

describe('formatting', () => {
  it('formats sizes and durations', () => {
    expect(fmtSize(512)).toBe('512 B'); expect(fmtSize(2048)).toBe('2.0 KB'); expect(fmtSize(3 * 1048576)).toBe('3.0 MB');
    expect(fmtMs(184.4)).toBe('184 ms'); expect(fmtMs(2310)).toBe('2.3 s');
  });
});
