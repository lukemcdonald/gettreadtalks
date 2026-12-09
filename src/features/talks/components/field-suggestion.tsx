'use client';

import { Button } from '@/components/ui';

/**
 * A suggested value under a field. The live region stays mounted while
 * `value` is null so a suggestion that arrives later is announced.
 */
export function FieldSuggestion({
  label,
  onDismiss,
  onUse,
  value,
}: {
  label: string;
  onDismiss: () => void;
  onUse: () => void;
  value: string | null;
}) {
  return (
    <output aria-live="polite" className="block">
      {value ? (
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="min-w-0 break-words">Suggested: {value}</span>
          <Button
            aria-label={`Use suggested ${label}`}
            onClick={onUse}
            size="xs"
            type="button"
            variant="outline"
          >
            Use
          </Button>
          <Button
            aria-label={`Dismiss suggested ${label}`}
            onClick={onDismiss}
            size="xs"
            type="button"
            variant="ghost"
          >
            Dismiss
          </Button>
        </div>
      ) : null}
    </output>
  );
}
