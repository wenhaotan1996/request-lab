// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TestsPanel from './TestsPanel';
import type { Assertion, Outcome } from '@/lib/tests';

const tests: Assertion[] = [{ on: true, name: 'Status is 201', kind: 'status', path: '', expected: '201' }];
const setup = (p: Partial<React.ComponentProps<typeof TestsPanel>> = {}) => {
  const props = { tests, onChange: vi.fn(), report: null as Outcome[] | null, canRun: true, onRun: vi.fn(), ...p };
  render(<TestsPanel {...props} />);
  return props;
};

describe('TestsPanel', () => {
  it('shows each assertion and appends a new one', async () => {
    const { onChange } = setup();
    expect(screen.getByDisplayValue('Status is 201')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Add assertion/ }));
    expect(onChange).toHaveBeenCalledWith([...tests, { on: true, name: '', kind: 'status', path: '', expected: '200' }]);
  });
  it('runs only when there is a response to check', async () => {
    const { onRun } = setup({ canRun: false });
    expect(screen.getByRole('button', { name: 'Run tests' })).toBeDisabled();
    expect(onRun).not.toHaveBeenCalled();
  });
  it('runs the tests on click', async () => {
    const { onRun } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Run tests' }));
    expect(onRun).toHaveBeenCalledTimes(1);
  });
  it('asks for a response before showing results', () => {
    setup();
    expect(screen.getByText(/Send the request to run these tests/)).toBeInTheDocument();
  });
  it('summarises results and shows expected versus actual for failures', () => {
    setup({ report: [
      { name: 'Status is 201', status: 'pass', expected: '201', actual: '201' },
      { name: '$.total equals 130', status: 'fail', expected: '130', actual: '128.4' },
      { name: 'Disabled one', status: 'skip', expected: '', actual: '' },
    ] });
    expect(screen.getByText('✓ 1 passed')).toBeInTheDocument();
    expect(screen.getByText('✕ 1 failed')).toBeInTheDocument();
    expect(screen.getByText('– 1 skipped')).toBeInTheDocument();
    expect(screen.getByText(/Expected: 130/)).toBeInTheDocument();
    expect(screen.getByText(/Actual: 128\.4/)).toBeInTheDocument();
  });
});
