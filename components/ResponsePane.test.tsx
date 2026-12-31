// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ResponsePane from './ResponsePane';
import type { Resp } from '@/lib/request';

const res = (p: Partial<Resp> = {}): Resp => ({ status: 200, statusText: 'OK', ms: 12, size: 4, headers: [['content-type', 'application/json']], body: '{"a":1}', binary: false, at: 0, ...p });
const show = (r: Resp) => render(<ResponsePane result={{ kind: 'done', res: r }} onCancel={vi.fn()} onClear={vi.fn()} view="pretty" indent={2} />);

describe('ResponsePane', () => {
  it('shows the status line and a JSON body', () => {
    show(res());
    expect(screen.getByText('200 OK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tree' })).toBeInTheDocument();
  });
  it('previews an image response and lets you download it', () => {
    show(res({ binary: true, body: '', headers: [['content-type', 'image/png']], image: { src: 'data:image/png;base64,AAAA', type: 'image/png' } }));
    expect(screen.getByRole('img', { name: 'Response image' })).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(screen.getByRole('button', { name: 'Download response' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Actual size' })).toBeInTheDocument();
  });
  it('explains other binary responses and disables download', () => {
    show(res({ binary: true, body: '', headers: [['content-type', 'application/pdf']] }));
    expect(screen.getByText('Unsupported binary response')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download response' })).toBeDisabled();
  });
});
