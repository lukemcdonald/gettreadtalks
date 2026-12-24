import type { ReactNode } from 'react';

import Image from 'next/image';

import { cn } from '@/utils';

interface AiSurfaceProps {
  children: ReactNode;
  className?: string;
}

/** Rounded sunrise panel. The `dark` class keeps it dark in both themes. */
export function AiSurface({ children, className }: AiSurfaceProps) {
  return (
    <div
      className={cn(
        'dark bg-background text-foreground ring-border relative isolate overflow-hidden rounded-3xl px-4 pt-40 pb-4 ring-1 sm:px-8 sm:pb-8 lg:p-14',
        className
      )}
    >
      <div className="absolute inset-x-0 top-0 -z-10 h-72 lg:h-full">
        <Image
          alt=""
          className="object-cover"
          fill
          sizes="(max-width: 1279px) 100vw, 1280px"
          src="/images/ai-sunrise.jpg"
        />
        <div className="to-background lg:from-background lg:via-background/50 absolute inset-0 bg-linear-to-b from-transparent lg:bg-linear-to-r lg:to-transparent" />
      </div>
      {children}
    </div>
  );
}
