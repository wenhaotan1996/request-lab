// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Tabs from './Tabs';

const tabs = [
  { id: 'a', label: 'Alpha', panel: <p>first panel</p> },
  { id: 'b', label: 'Beta', count: 2, panel: <p>second panel</p> },
];
const panelOf = (text: string) => screen.getByText(text).parentElement as HTMLElement;

describe('Tabs', () => {
  it('shows the initial tab and hides the others', () => {
    render(<Tabs tabs={tabs} initial="a" />);
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('aria-selected', 'true');
    expect(panelOf('first panel')).not.toHaveAttribute('hidden');
    expect(panelOf('second panel')).toHaveAttribute('hidden');
  });
  it('switches panels when a tab is clicked', async () => {
    render(<Tabs tabs={tabs} initial="a" />);
    await userEvent.click(screen.getByRole('tab', { name: /Beta/ }));
    expect(screen.getByRole('tab', { name: /Beta/ })).toHaveAttribute('aria-selected', 'true');
    expect(panelOf('first panel')).toHaveAttribute('hidden');
    expect(panelOf('second panel')).not.toHaveAttribute('hidden');
  });
  it('shows a count next to the label', () => {
    render(<Tabs tabs={tabs} initial="a" />);
    expect(screen.getByRole('tab', { name: /Beta/ })).toHaveTextContent('2');
  });
});
