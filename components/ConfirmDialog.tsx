'use client';
import type { ReactNode } from 'react';
import Dialog from './ui/Dialog';
import { btnDanger, btnOutline } from '@/lib/ui';

type Props = { open: boolean; title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onClose: () => void };

export default function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} title={title}
      footer={<><button autoFocus className={btnOutline} onClick={onClose}>Cancel</button><button className={btnDanger} onClick={onConfirm}>{confirmLabel}</button></>}>
      {children}
    </Dialog>
  );
}
