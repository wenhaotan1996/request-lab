// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ShortcutsDialog from './ShortcutsDialog';

describe('ShortcutsDialog', () => {
  it('lists shortcuts by group when open', () => {
    render(<ShortcutsDialog open onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
    for (const group of ['General', 'Request editing', 'Navigation', 'Collections']) expect(screen.getByText(group)).toBeInTheDocument();
  });
  it('filters as you type', async () => {
    render(<ShortcutsDialog open onClose={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Search shortcuts'), 'palette');
    expect(screen.getByText('Open the command palette')).toBeInTheDocument();
    expect(screen.queryByText('Send the request')).not.toBeInTheDocument();
  });
  it('says so when nothing matches', async () => {
    render(<ShortcutsDialog open onClose={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Search shortcuts'), 'zzzz');
    expect(screen.getByRole('status')).toHaveTextContent('No shortcuts match');
  });
  it('closes from the close button', async () => {
    const onClose = vi.fn();
    render(<ShortcutsDialog open onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
