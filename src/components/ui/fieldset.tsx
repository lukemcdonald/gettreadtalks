'use client';

import type { ComponentProps, ReactElement } from 'react';

import { Fieldset as FieldsetPrimitiveRoot } from '@/components/ui/primitives/fieldset';
import { cn } from '@/utils';

type FieldsetProps = ComponentProps<typeof FieldsetPrimitiveRoot>;

export function Fieldset({ className, ...props }: FieldsetProps): ReactElement {
  return (
    <FieldsetPrimitiveRoot
      className={cn('flex w-full flex-col gap-6', className)}
      {...props}
    />
  );
}
