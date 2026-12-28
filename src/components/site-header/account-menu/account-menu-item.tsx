'use client';

import type { Route } from 'next';
import type { ComponentType, SVGProps } from 'react';

import { MenuItem } from '@/components/ui';
import { Link } from '@/components/ui/link';
import { cn } from '@/utils';

interface AccountMenuItemProps {
  className?: string;
  'data-testid'?: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
}

export function AccountMenuItem({
  className,
  'data-testid': testId,
  href,
  icon: Icon,
  label,
}: AccountMenuItemProps) {
  return (
    <MenuItem
      className={cn(
        'min-h-10 w-full items-center justify-start px-3 py-2',
        className
      )}
      render={<Link data-testid={testId} href={href as Route} />}
    >
      <Icon className="size-5" />
      {label}
    </MenuItem>
  );
}
