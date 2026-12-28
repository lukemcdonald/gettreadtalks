'use client';

import type { FormFieldProps } from './form-field';
import type { ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';

import { Input } from '../primitives/input';
import { FormField } from './form-field';

type TextFieldProps<T extends FieldValues> = ComponentProps<typeof Input> &
  Omit<FormFieldProps<T>, 'children'>;

export function TextField<T extends FieldValues>({
  control,
  description,
  label,
  name,
  required,
  rules,
  ...delegated
}: TextFieldProps<T>) {
  return (
    <FormField
      control={control}
      description={description}
      label={label}
      name={name}
      required={required}
      rules={rules}
    >
      {(field, fieldState) => (
        <Input
          size="lg"
          {...delegated}
          {...field}
          aria-invalid={fieldState.invalid}
          id={field.name}
          required={required}
        />
      )}
    </FormField>
  );
}
