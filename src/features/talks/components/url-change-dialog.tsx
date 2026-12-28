'use client';

import { ConfirmDialog } from '@/components/ui';

interface UrlChangeDialogProps {
  newUrl: string;
  oldUrl: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function UrlChangeDialog({
  newUrl,
  oldUrl,
  onConfirm,
  onOpenChange,
  open,
}: UrlChangeDialogProps) {
  return (
    <ConfirmDialog
      confirmLabel="Save Anyway"
      description={
        <span className="mt-2 block space-y-1 text-sm">
          <span className="block">
            <span className="text-muted-foreground">From:</span>{' '}
            <code className="bg-muted rounded px-1.5 py-0.5 text-xs">
              {oldUrl}
            </code>
          </span>
          <span className="block">
            <span className="text-muted-foreground">To:</span>{' '}
            <code className="bg-muted rounded px-1.5 py-0.5 text-xs">
              {newUrl}
            </code>
          </span>
        </span>
      }
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      open={open}
      title="This will change the talk URL"
    />
  );
}
