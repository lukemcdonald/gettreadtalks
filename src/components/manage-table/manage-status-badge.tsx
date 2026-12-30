import type { StatusType } from '@/lib/entities/types';

import { Badge } from '@/components/ui';
import { cn } from '@/utils';

function getManageStatus(status?: StatusType) {
  if (status === 'published') {
    return { dotClass: 'bg-emerald-500', label: 'Published' };
  }

  return { dotClass: 'bg-amber-500', label: 'Draft' };
}

export function ManageStatusBadge({ status }: { status?: StatusType }) {
  const { dotClass, label } = getManageStatus(status);

  return (
    <Badge variant="outline">
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', dotClass)}
      />
      {label}
    </Badge>
  );
}

export function ManageStatusDot({
  className,
  status,
}: {
  className?: string;
  status?: StatusType;
}) {
  const { dotClass, label } = getManageStatus(status);

  return (
    <span
      className={cn(
        'inline-block size-1.5 shrink-0 rounded-full',
        dotClass,
        className
      )}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}
