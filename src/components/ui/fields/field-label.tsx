'use client';

import type { ComponentProps } from 'react';

import { FieldLabel as BaseFieldLabel } from '../primitives/field';

type FieldLabelProps = ComponentProps<typeof BaseFieldLabel> & {
  required?: boolean;
};

export function FieldLabel({
  className,
  required,
  children,
  ...delegated
}: FieldLabelProps) {
  return (
    <BaseFieldLabel className={className} {...delegated}>
      {children}
      {!!required && <span className="text-destructive">*</span>}
    </BaseFieldLabel>
  );
}
