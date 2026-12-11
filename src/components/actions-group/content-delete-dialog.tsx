'use client';

import { useId, useState } from 'react';

import { Button, Input, Label } from '@/components/ui';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/primitives/alert-dialog';

/** Delete waits until the admin types the exact title (or "delete" when there is none). */
export function ContentDeleteDialog({
  contentTitle,
  contentType,
  isDeleting,
  onDelete,
  onOpenChange,
  open,
}: {
  contentTitle?: string;
  contentType: string;
  isDeleting: boolean;
  onDelete: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const inputId = useId();
  const [typed, setTyped] = useState('');
  const confirmText = contentTitle?.trim() || 'delete';
  const isConfirmed = typed.trim() === confirmText;

  return (
    <AlertDialog
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setTyped('');
        }

        onOpenChange(nextOpen);
      }}
      open={open}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete {contentTitle ? `"${contentTitle}"` : `this ${contentType}`}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the{' '}
            {contentType} and all associated data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form
          className="flex flex-col gap-2 px-6 pb-6"
          onSubmit={(event) => {
            event.preventDefault();

            if (isConfirmed && !isDeleting) {
              onDelete();
            }
          }}
        >
          <Label htmlFor={inputId}>
            Type <span className="font-semibold">{confirmText}</span> to confirm
          </Label>
          <Input
            autoComplete="off"
            data-testid="delete-confirm-input"
            id={inputId}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            value={typed}
          />
        </form>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>
            Cancel
          </AlertDialogClose>
          <Button
            disabled={!isConfirmed}
            loading={isDeleting}
            onClick={onDelete}
            variant="destructive"
          >
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
