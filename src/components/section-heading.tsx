import type { ReactNode } from 'react';

import { cn } from '@/utils';

interface SectionHeadingProps {
  className?: string;
  heading: ReactNode;
  meta?: ReactNode;
}

export function SectionHeading({
  className,
  heading,
  meta,
}: SectionHeadingProps) {
  return (
    <h2 className={cn('flex items-center gap-4 text-lg', className)}>
      <span className="shrink-0 font-bold">{heading}</span>
      <hr className="bg-input h-px grow border-none" />
      {!!meta && (
        <span className="text-muted-foreground shrink-0 text-xs tracking-wide uppercase">
          {meta}
        </span>
      )}
    </h2>
  );
}
