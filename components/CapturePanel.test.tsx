// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CapturePanel from './CapturePanel';
import type { Capture } from '@/lib/extract';

const row = (p: Partial<Capture> = {}): Capture => ({ on: true, name: '', source: 'json', path: '', ...p });
const setup = (p: Partial<React.ComponentProps<typeof CapturePanel>> = {}) => {
  const props = { captures: [] as Capture[], onChange: vi.fn(), session: {}, onClearSession: vi.fn(), ...p };
  render(<CapturePanel {...props} />);
  return props;
};

describe('CapturePanel', () => {
  it('adds an empty row', async () => {
    const { onChange } = setup();
    await userEvent.click(screen.getByRole('button', { name: /Add value to save/ }));
    expect(onChange).toHaveBeenCalledWith([row()]);
  });
  it('edits and removes rows', async () => {
    const { onChange } = setup({ captures: [row()] });
    fireEvent.change(screen.getByLabelText('Variable name'), { target: { value: 'token' } });
    expect(onChange).toHaveBeenLastCalledWith([row({ name: 'token' })]);
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
  it('flags invalid variable names', () => {
    setup({ captures: [row({ name: 'bad name' })] });
    expect(screen.getByLabelText('Variable name')).toHaveAttribute('aria-invalid', 'true');
  });
  it('has no path to fill in for the status code', () => {
    setup({ captures: [row({ name: 's', source: 'status' })] });
    expect(screen.getByLabelText('Path or header name')).toBeDisabled();
  });
  it('lists saved values masked, can reveal them, and can clear them', async () => {
    const { onClearSession } = setup({ session: { token: 'abc123' } });
    expect(screen.getByText(/\{\{token\}\}/)).toHaveTextContent('{{token}} = ••••••');
    await userEvent.click(screen.getByRole('button', { name: 'Show values' }));
    expect(screen.getByText(/\{\{token\}\}/)).toHaveTextContent('{{token}} = abc123');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClearSession).toHaveBeenCalled();
  });
  it('shows no saved-values box when there are none', () => {
    setup();
    expect(screen.queryByText('Saved in this tab')).not.toBeInTheDocument();
  });
});
