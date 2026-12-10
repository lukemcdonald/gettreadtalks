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
  /** Content between the header and the footer, such as choices to confirm. */
  children?: ReactNode;
  confirmDisabled?: boolean;
  confirmLabel?: string;
  confirmVariant?: 'default' | 'destructive';
  description: ReactNode;
  /** Without it, only the cancel button shows. */
  onConfirm?: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}

export function ConfirmDialog({
  cancelLabel = 'Cancel',
  children,
  confirmDisabled,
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
        {children ? <div className="px-6 pb-6">{children}</div> : null}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>
            {cancelLabel}
          </AlertDialogClose>
          {onConfirm ? (
            <AlertDialogClose
              disabled={confirmDisabled}
              onClick={onConfirm}
              render={<Button variant={confirmVariant} />}
            >
              {confirmLabel}
            </AlertDialogClose>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
