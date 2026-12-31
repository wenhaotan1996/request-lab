import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// jsdom lacks a few browser APIs the app uses. Only set them up when running in a DOM environment.
if (typeof window !== 'undefined') {
  // <dialog>: showModal/close just toggle the `open` attribute, and close fires the `close` event like a browser.
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const matchMedia = (query: string) => ({ matches: false, media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() });
  Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: matchMedia });
  Object.defineProperty(globalThis, 'matchMedia', { writable: true, configurable: true, value: matchMedia });
}
