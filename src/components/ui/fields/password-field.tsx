'use client';

import type { FormFieldProps } from './form-field';
import type { ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';

import { FormField } from './form-field';
import { PasswordInput } from './password-input';

type PasswordFieldProps<T extends FieldValues> = Omit<
  ComponentProps<typeof PasswordInput>,
  'type'
> &
  Omit<FormFieldProps<T>, 'children'>;

export function PasswordField<T extends FieldValues>({
  control,
  description,
  label,
  name,
  required,
  rules,
  ...delegated
}: PasswordFieldProps<T>) {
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
        <PasswordInput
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
