import type { ReactNode } from 'react';

interface FooterColumnProps {
  children: ReactNode;
  title: string;
}

export function FooterColumn({ children, title }: FooterColumnProps) {
  return (
    <div className="space-y-4">
      <p className="text-foreground text-sm font-semibold uppercase">{title}</p>
      <nav aria-label={title} className="flex flex-col space-y-2">
        {children}
      </nav>
    </div>
  );
}
