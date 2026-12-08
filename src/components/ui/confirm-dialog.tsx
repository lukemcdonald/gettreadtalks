'use client';

import type { ReactNode } from 'react';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from '@/components/ui/primitives/alert-dialog';
import { Button } from '@/components/ui/primitives/button';

interface ConfirmDialogProps {
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: 'default' | 'destructive';
  description: ReactNode;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}

/** Blocking confirm with Cancel and one confirm action. */
export function ConfirmDialog({
  cancelLabel = 'Cancel',
  confirmLabel,
  confirmVariant = 'default',
  description,
  onConfirm,
  onOpenChange,
  open,
  title,
}: ConfirmDialogProps) {
  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>
            {cancelLabel}
          </AlertDialogClose>
          <AlertDialogClose
            onClick={onConfirm}
            render={<Button variant={confirmVariant} />}
          >
            {confirmLabel}
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
