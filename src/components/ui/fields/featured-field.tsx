'use client';

import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { CheckboxField } from './checkbox-field';

interface FeaturedFieldProps<T extends FieldValues> {
  control: Control<T>;
  description?: string;
  label?: string;
  name: FieldPath<T>;
}

export function FeaturedField<T extends FieldValues>({
  control,
  description,
  label = 'Featured',
  name,
}: FeaturedFieldProps<T>) {
  return (
    <CheckboxField
      control={control}
      description={description}
      label={label}
      name={name}
    />
  );
}
