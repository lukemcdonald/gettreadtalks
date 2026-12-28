'use client';

import type {
  ComponentPropsWithoutRef,
  FormEventHandler,
  ReactNode,
} from 'react';
import type { FieldErrors, FieldValues } from 'react-hook-form';

import { Fieldset } from '@/components/ui';

import { AuthFormError } from './auth-form-error';

interface AuthCardFormProps {
  children: ReactNode;
  error?: FieldErrors<FieldValues>['root'];
  isSubmitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function AuthCardForm({
  children,
  error,
  isSubmitting,
  onSubmit,
  ...delegated
}: AuthCardFormProps & ComponentPropsWithoutRef<'form'>) {
  return (
    // A plain form: the Coss Form runs the browser's own email check first and
    // blocks the submit, so the message never shows.
    <form
      className="flex w-full flex-col gap-6"
      noValidate
      onSubmit={onSubmit}
      {...delegated}
    >
      <AuthFormError error={error} />
      <Fieldset disabled={isSubmitting}>{children}</Fieldset>
    </form>
  );
}
