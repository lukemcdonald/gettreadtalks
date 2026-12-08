'use client';

import { ConfirmDialog } from '@/components/ui';

export function UnsavedChangesDialog({
  onLeave,
  onOpenChange,
  open,
}: {
  onLeave: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <ConfirmDialog
      cancelLabel="Stay"
      confirmLabel="Leave"
      confirmVariant="destructive"
      description="Your unsaved changes will be lost."
      onConfirm={onLeave}
      onOpenChange={onOpenChange}
      open={open}
      title="Leave with unsaved changes?"
    />
  );
}
