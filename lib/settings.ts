import type { Method } from './data';
import type { BodyType } from './draft';

export type Settings = {
  theme: 'system' | 'light' | 'dark'; accent: 'teal' | 'indigo' | 'rose' | 'amber'; density: 'comfortable' | 'compact';
  fontSize: number; wrap: boolean; lineNumbers: boolean; timeoutMs: number; view: 'pretty' | 'raw'; indent: 2 | 4; historyLimit: number; defaultMethod: Method; defaultBody: BodyType; syntax: boolean;
};
export const defaultSettings: Settings = {
  theme: 'system', accent: 'teal', density: 'comfortable', fontSize: 12, wrap: false, lineNumbers: true, timeoutMs: 30_000, view: 'pretty', indent: 2, historyLimit: 100, defaultMethod: 'GET', defaultBody: 'none', syntax: true,
};
export const ACCENTS: Record<Settings['accent'], [string, string]> = {
  teal: ['Teal', '#0b7a70'], indigo: ['Indigo', '#4a45c9'], rose: ['Rose', '#be185d'], amber: ['Amber', '#a35c00'],
};
