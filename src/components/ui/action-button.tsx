import type { LucideIcon } from 'lucide-react';

import { Button } from './primitives/button';

interface ActionButtonProps {
  'data-testid'?: string;
  icon: LucideIcon;
  label: string;
  loading?: boolean;
  onClick: () => void;
  pressed?: boolean;
}

/** Labeled sidebar action; a pressed toggle fills its icon. */
export function ActionButton({
  'data-testid': testId,
  icon: Icon,
  label,
  loading,
  onClick,
  pressed,
}: ActionButtonProps) {
  return (
    <Button
      aria-pressed={pressed}
      data-testid={testId}
      loading={loading}
      onClick={onClick}
      variant="secondary"
    >
      <Icon
        className={pressed ? 'fill-current' : undefined}
        strokeWidth={2.5}
      />
      {label}
    </Button>
  );
}
