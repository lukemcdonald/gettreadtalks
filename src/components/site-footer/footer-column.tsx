import type { ReactNode } from 'react';

import { FooterTitle } from '@/components/site-footer/footer-title';
import { cn } from '@/utils';

interface FooterColumnProps {
  children: ReactNode;
  className?: string;
  title: string;
}

export function FooterColumn({
  children,
  className,
  title,
}: FooterColumnProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <FooterTitle>{title}</FooterTitle>
      <nav aria-label={title} className="flex flex-col space-y-2">
        {children}
      </nav>
    </div>
  );
}
