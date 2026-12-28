import type { ReactNode } from 'react';

interface MediaCardTitleProps {
  children: ReactNode;
  level?: 2 | 3;
}

export function MediaCardTitle({ children, level = 2 }: MediaCardTitleProps) {
  const Heading = level === 3 ? 'h3' : 'h2';

  return (
    <Heading className="line-clamp-2 text-base font-semibold text-balance">
      {children}
    </Heading>
  );
}
