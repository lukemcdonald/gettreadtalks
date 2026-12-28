'use client';

import type { FormFieldProps } from './form-field';
import type { ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';

import { Textarea } from '../primitives/textarea';
import { FormField } from './form-field';

type TextareaFieldProps<T extends FieldValues> = ComponentProps<
  typeof Textarea
> &
  Omit<FormFieldProps<T>, 'children'>;

export function TextareaField<T extends FieldValues>({
  control,
  description,
  label,
  name,
  required,
  rules,
  ...delegated
}: TextareaFieldProps<T>) {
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
        <Textarea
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
