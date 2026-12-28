'use client';

import type { FieldErrors, FieldValues } from 'react-hook-form';

import { Field, FieldError } from '../primitives/field';

interface FormErrorProps {
  error?: FieldErrors<FieldValues>['root'];
}

export function FormError({ error }: FormErrorProps) {
  if (!error?.message) {
    return null;
  }

  return (
    <Field
      className="bg-destructive/15 rounded-md p-3"
      data-slot="form-error"
      invalid
      role="alert"
    >
      <FieldError match>{error.message}</FieldError>
    </Field>
  );
}
