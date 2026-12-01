import type { ReactNode } from 'react';

import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui';

interface ListRemoveButtonProps {
  icon: ReactNode;
  label: string;
  loading?: boolean;
  onRemove: () => void;
}

/** Icon button with a tooltip for removing a row from a user list. */
export function ListRemoveButton({
  icon,
  label,
  loading,
  onRemove,
}: ListRemoveButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={() => (
          <Button
            aria-label={label}
            loading={loading}
            onClick={onRemove}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            {icon}
          </Button>
        )}
      />
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}
