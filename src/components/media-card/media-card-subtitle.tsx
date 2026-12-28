import type { ReactNode } from 'react';

import { CardDescription } from '@/components/ui';

export function MediaCardSubtitle({ children }: { children: ReactNode }) {
  return (
    <CardDescription className="min-w-0 text-pretty">
      {children}
    </CardDescription>
  );
}
