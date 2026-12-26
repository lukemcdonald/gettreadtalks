'use client';

import type { FieldError, FieldErrors, FieldValues } from 'react-hook-form';

import { cn } from '@/utils';

import { Field, FieldError as FieldErrorComponent } from '../primitives/field';

interface FormErrorProps {
  className?: string;
  error?: FieldError | FieldError[] | FieldErrors<FieldValues>['root'];
}

function getUniqueErrorMessages(errors: FieldError[]) {
  return [...new Map(errors.map((err) => [err.message, err])).values()]
    .map((err) => err.message)
    .filter((message): message is string => Boolean(message));
}

function formatErrorMessage(error: FormErrorProps['error']) {
  if (!error) {
    return null;
  }

  if (!Array.isArray(error)) {
    return error.message;
  }

  return formatErrorMessages(getUniqueErrorMessages(error));
}

function formatErrorMessages(messages: string[]) {
  if (messages.length <= 1) {
    return messages[0] ?? null;
  }

  return (
    <ul className="ml-4 flex list-disc flex-col gap-1">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

export function FormError({ className, error }: FormErrorProps) {
  const errorMessage = formatErrorMessage(error);

  if (!errorMessage) {
    return null;
  }

  return (
    <Field
      className={cn('bg-destructive/15 rounded-md p-3', className)}
      data-slot="form-error"
      invalid
      role="alert"
    >
      <FieldErrorComponent match>{errorMessage}</FieldErrorComponent>
    </Field>
  );
}
