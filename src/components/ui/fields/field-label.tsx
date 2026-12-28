'use client';

import type { ComponentProps } from 'react';

import { FieldLabel as BaseFieldLabel } from '../primitives/field';

type FieldLabelProps = ComponentProps<typeof BaseFieldLabel> & {
  required?: boolean;
};

export function FieldLabel({
  required,
  children,
  ...delegated
}: FieldLabelProps) {
  return (
    <BaseFieldLabel {...delegated}>
      {children}
      {!!required && <span className="text-destructive">*</span>}
    </BaseFieldLabel>
  );
}
