import type { ReactNode } from 'react';

interface FooterTitleProps {
  children: ReactNode;
}

export function FooterTitle({ children }: FooterTitleProps) {
  return (
    <p className="text-foreground text-sm font-semibold uppercase">
      {children}
    </p>
  );
}
