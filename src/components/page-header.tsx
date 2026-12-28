import type { ReactNode } from 'react';

import { cva } from 'class-variance-authority';

const titleVariants = cva('tracking-tight text-balance', {
  variants: {
    size: {
      lg: 'text-4xl sm:text-5xl lg:text-6xl',
      md: 'text-3xl sm:text-4xl',
    },
  },
});

const descriptionVariants = cva('text-muted-foreground', {
  variants: {
    size: {
      lg: 'mt-4 text-xl sm:text-2xl',
      md: 'mt-3 text-xl',
    },
  },
});

interface PageHeaderProps {
  description?: ReactNode;
  size?: 'md' | 'lg';
  title: string;
}

export function PageHeader({
  description,
  size = 'md',
  title,
}: PageHeaderProps) {
  return (
    <header className="max-w-prose min-w-0 space-y-2">
      <h1 className={titleVariants({ size })}>{title}</h1>
      {!!description && (
        <div className={descriptionVariants({ size })}>{description}</div>
      )}
    </header>
  );
}
