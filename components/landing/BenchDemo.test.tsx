// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BenchDemo from './BenchDemo';

/** Fakes the test API, which echoes the posted body and adds an id. */
const echo = () => vi.fn(async (_url: unknown, init?: RequestInit) => new Response(
  JSON.stringify({ ...JSON.parse(String(init?.body)), id: 101 }),
  { status: 201, statusText: 'Created', headers: { 'content-type': 'application/json' } },
));
const send = () => userEvent.click(screen.getByRole('button', { name: 'Send' }));

afterEach(() => vi.unstubAllGlobals());

describe('BenchDemo', () => {
  it('sends nothing until the visitor presses Send', () => {
    vi.stubGlobal('fetch', echo());
    render(<BenchDemo />);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getAllByLabelText('not run')).toHaveLength(5);
  });

  it('shows the response and explains the failed check', async () => {
    vi.stubGlobal('fetch', echo());
    render(<BenchDemo />);
    await send();
    expect(await screen.findByText('201 Created')).toBeInTheDocument();
    expect(screen.getAllByLabelText('pass')).toHaveLength(4);
    expect(screen.getAllByLabelText('fail')).toHaveLength(1);
    expect(screen.getByText(/put the word “invoice” in the body/)).toBeInTheDocument();
  });

  it('passes every check once the body mentions an invoice', async () => {
    vi.stubGlobal('fetch', echo());
    render(<BenchDemo />);
    fireEvent.change(screen.getByLabelText('Body you send'), { target: { value: JSON.stringify({ title: 'Order note', body: 'See invoice 42' }) } });
    await send();
    await screen.findByText('201 Created');
    expect(screen.getAllByLabelText('pass')).toHaveLength(5);
    expect(screen.queryByText(/To pass the last check/)).not.toBeInTheDocument();
  });

  it('says what went wrong when the API can’t be reached, and can send again', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    render(<BenchDemo />);
    await send();
    expect(await screen.findByText('Network or CORS error.')).toBeInTheDocument();
    await send();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ignores a second press while a request is in flight', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<BenchDemo />);
    await send();
    await userEvent.click(screen.getByRole('button', { name: 'Sending' }));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
