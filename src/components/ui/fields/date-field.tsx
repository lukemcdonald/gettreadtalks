'use client';

import type { ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';

import { TextField } from './text-field';

export function DateField<T extends FieldValues>(
  props: Omit<ComponentProps<typeof TextField<T>>, 'type'>
) {
  return <TextField {...props} type="date" />;
}
