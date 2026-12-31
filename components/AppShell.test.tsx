// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AppShell from './AppShell';

const json = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, ...init });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => json({ id: 101, title: 'hello' }, { status: 201, statusText: 'Created' })));
});
afterEach(() => vi.unstubAllGlobals());

describe('AppShell (whole app, with fetch faked)', () => {
  it('sends the request and shows the response', async () => {
    render(<AppShell />);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('201 Created')).toBeInTheDocument();
    const calls = vi.mocked(fetch).mock.calls;
    expect(calls).toHaveLength(1);
    expect(String(calls[0][0])).toBe('https://jsonplaceholder.typicode.com/posts');
  });
  it('blocks sending while a {{variable}} is undefined', async () => {
    render(<AppShell />);
    const url = screen.getByLabelText('Request URL');
    await userEvent.clear(url);
    await userEvent.type(url, '{{{{nope}}/x'); // user-event treats "{{" as a literal "{"
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Missing variables')).toBeInTheDocument();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
  it('saves a new request into a collection', async () => {
    render(<AppShell />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]); // the editor's Save comes first in the page
    const dialog = screen.getByRole('dialog', { name: 'Save request' });
    await userEvent.type(within(dialog).getByLabelText('Request name'), 'My request');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Saved “My request” to “example”/)).toBeInTheDocument();
  });
  it('opens the shortcuts dialog from the keyboard', async () => {
    render(<AppShell />);
    await userEvent.keyboard('{Control>}/{/Control}');
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
  });
});
