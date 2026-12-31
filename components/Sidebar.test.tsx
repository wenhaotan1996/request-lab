// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import Sidebar from './Sidebar';
import type { Collection, SavedRequest } from '@/lib/collections';

const req = (id: string, name: string): SavedRequest => ({ id, name, draft: { method: 'GET', url: `https://x/${id}`, body: '', params: [], headers: [], tests: [] } });
const cols: Collection[] = [
  { id: 'a', name: 'Alpha', requests: [req('r1', 'One'), req('r2', 'Two')], collections: [] },
  { id: 'b', name: 'Beta', requests: [req('r3', 'Three')], collections: [] },
];
const setup = (p: Partial<ComponentProps<typeof Sidebar>> = {}) => {
  const props: ComponentProps<typeof Sidebar> = {
    open: true, collapsed: false, onCollapse: vi.fn(), cols, activeId: null, onOpen: vi.fn(), onMove: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn(),
    onRenameRequest: vi.fn(), onNewCollection: vi.fn(), onNewRequest: vi.fn(), onTransfer: vi.fn(), onDuplicateCollection: vi.fn(), onExportCollection: vi.fn(),
    onRunCollection: vi.fn(), onRenameCollection: vi.fn(), onDeleteCollection: vi.fn(), onMoveCollection: vi.fn(),
    history: [], onReopen: vi.fn(), onRemoveHistory: vi.fn(), onClearHistory: vi.fn(), ...p,
  };
  render(<Sidebar {...props} />);
  return props;
};
const openMenu = (name: string) => userEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }));

describe('Sidebar', () => {
  it('shows collections with request counts and their requests', () => {
    setup();
    expect(screen.getByText('Alpha').closest('summary')).toHaveTextContent('2');
    for (const n of ['One', 'Two', 'Three']) expect(screen.getByText(n)).toBeInTheDocument();
  });
  it('opens a request when clicked and marks the open one', async () => {
    const { onOpen } = setup({ activeId: 'r2' });
    await userEvent.click(screen.getByText('One'));
    expect(onOpen).toHaveBeenCalledWith('r1');
    expect(screen.getByText('Two').closest('[aria-current]')).toHaveAttribute('aria-current', 'true');
  });
  it('filters the tree as you type and explains an empty result', async () => {
    setup();
    await userEvent.type(screen.getByLabelText('Filter collections and requests'), 'three');
    expect(screen.queryByText('One')).not.toBeInTheDocument();
    expect(screen.getByText('Three')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Filter collections and requests'));
    await userEvent.type(screen.getByLabelText('Filter collections and requests'), 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('No collections or requests match');
  });
  it('renames a request inline', async () => {
    const { onRenameRequest } = setup();
    await openMenu('One');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const box = screen.getByLabelText('Request name');
    fireEvent.change(box, { target: { value: 'Uno' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onRenameRequest).toHaveBeenCalledWith('r1', 'Uno');
  });
  it('cancels a rename with Escape', async () => {
    const { onRenameRequest } = setup();
    await openMenu('One');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
    fireEvent.keyDown(screen.getByLabelText('Request name'), { key: 'Escape' });
    expect(onRenameRequest).not.toHaveBeenCalled();
  });
  it('asks for confirmation before deleting a request', async () => {
    const { onDelete } = setup();
    await openMenu('One');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete request?' });
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith('r1');
  });
  it('offers run, duplicate and export on a collection', async () => {
    const { onRunCollection, onDuplicateCollection } = setup();
    await openMenu('Alpha');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Run collection…' }));
    expect(onRunCollection).toHaveBeenCalledWith('a');
    await openMenu('Alpha');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onDuplicateCollection).toHaveBeenCalledWith('a');
  });
  it('moves a request into another collection by dragging', async () => {
    const { onMove } = setup();
    const dataTransfer = { setData: vi.fn(), getData: vi.fn(), effectAllowed: '', dropEffect: '' };
    const row = screen.getByText('One').closest('[draggable]') as HTMLElement;
    const target = screen.getByText('Beta').closest('summary') as HTMLElement;
    fireEvent.dragStart(row, { dataTransfer });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); // the drag state is set on the next tick
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    expect(onMove).toHaveBeenCalledWith('r1', { kind: 'col', id: 'b', pos: 'in' });
  });
  it('shows history and reopens an entry', async () => {
    const entry = { id: 'h1', at: Date.now(), method: 'GET' as const, url: 'https://x/users', status: 200, ms: 5, draft: req('h', 'h').draft };
    const { onReopen } = setup({ history: [entry] });
    await userEvent.click(screen.getByRole('button', { name: '/users' }));
    expect(onReopen).toHaveBeenCalledWith(entry);
  });
});
