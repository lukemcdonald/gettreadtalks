import type { ReactNode } from 'react';

import Image from 'next/image';

interface AiSurfaceProps {
  children: ReactNode;
  preload?: boolean;
}

export function AiSurface({ children, preload }: AiSurfaceProps) {
  return (
    <div className="dark bg-background text-foreground ring-border relative isolate overflow-hidden rounded-3xl px-4 pt-40 pb-4 ring-1 sm:px-8 sm:pb-8 lg:p-14">
      <div className="absolute inset-x-0 top-0 -z-10 h-72 lg:h-full">
        <Image
          alt=""
          className="object-cover"
          fetchPriority={preload ? 'high' : undefined}
          fill
          preload={preload}
          sizes="(max-width: 1279px) 100vw, 1280px"
          src="/images/ai-sunrise.jpg"
        />
        <div className="to-background lg:from-background lg:via-background/50 absolute inset-0 bg-linear-to-b from-transparent lg:bg-linear-to-r lg:to-transparent" />
      </div>
      {children}
    </div>
  );
}
