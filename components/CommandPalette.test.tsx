// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CommandPalette, { type Command } from './CommandPalette';

const make = () => {
  const send = vi.fn(); const settings = vi.fn(); const onClose = vi.fn();
  const commands: Command[] = [
    { id: 'send', group: 'Request', title: 'Send request', hint: '⌘↵', run: send },
    { id: 'settings', group: 'Settings', title: 'Open settings', run: settings },
  ];
  render(<CommandPalette open onClose={onClose} commands={commands} />);
  return { send, settings, onClose };
};

describe('CommandPalette', () => {
  it('groups commands and highlights the first', () => {
    make();
    expect(screen.getByText('Request')).toBeInTheDocument();
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
  });
  it('filters by what you type', async () => {
    make();
    await userEvent.type(screen.getByRole('combobox'), 'sett');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option')).toHaveTextContent('Open settings');
  });
  it('runs the selected command on Enter, then closes', async () => {
    const { settings, onClose } = make();
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(settings).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalled();
  });
  it('runs a command when it is clicked', async () => {
    const { send } = make();
    await userEvent.click(screen.getByRole('option', { name: /Send request/ }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });
  it('explains an empty result', async () => {
    make();
    await userEvent.type(screen.getByRole('combobox'), 'qqqq');
    expect(screen.getByText('No matching commands.')).toBeInTheDocument();
  });
});
