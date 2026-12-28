import type { ComponentProps } from 'react';

import { cn } from '@/utils';

export function Container({ className, ...delegated }: ComponentProps<'div'>) {
  return <div className={cn('container', className)} {...delegated} />;
}
