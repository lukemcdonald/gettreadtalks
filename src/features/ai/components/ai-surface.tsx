import type { ReactNode } from 'react';

import Image from 'next/image';

interface AiSurfaceProps {
  children: ReactNode;
  preload?: boolean;
}

export function AiSurface({ children, preload }: AiSurfaceProps) {
  return (
    <div className="dark bg-background text-foreground ring-border relative isolate overflow-hidden rounded-3xl px-4 pt-40 pb-4 ring-1 sm:px-8 sm:pb-8 lg:p-14">
      <div className="bg-background absolute top-0 right-0 -z-10 h-72 w-full lg:h-full lg:w-3/5">
        <Image
          alt=""
          className="object-cover opacity-80 lg:object-bottom"
          fetchPriority={preload ? 'high' : undefined}
          fill
          preload={preload}
          sizes="(max-width: 1023px) 100vw, 768px"
          src="/images/ai-spotlight.jpg"
        />
        <div className="bg-primary/80 absolute inset-0 mix-blend-multiply" />
        <div className="to-background/60 absolute inset-0 hidden bg-linear-to-b from-transparent lg:block" />
        <div className="to-background lg:from-background absolute inset-0 bg-linear-to-b from-transparent lg:bg-linear-to-r lg:to-transparent" />
      </div>
      {children}
    </div>
  );
}
