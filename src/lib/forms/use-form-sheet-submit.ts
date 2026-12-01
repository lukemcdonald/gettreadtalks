'use client';

import type { ActionResult } from '@/lib/forms/types';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { useTransition } from 'react';

import { setServerErrors } from '@/lib/forms/react-hook-form';

export interface UseFormSheetSubmitOptions<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
> {
  closeOnSuccess?: boolean;
  // oxlint-disable-next-line typescript/no-explicit-any -- matches react-hook-form's own context default
  form: UseFormReturn<TFieldValues, any, TValues>;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (data: TResult, values: TValues) => void | Promise<void>;
  submit: (values: TValues) => Promise<ActionResult<TResult>>;
}

/** Runs a form action in a transition, maps server errors onto the form, and closes on success. */
export function useFormSheetSubmit<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
>({
  closeOnSuccess = true,
  form,
  onOpenChange,
  onSuccess,
  submit,
}: UseFormSheetSubmitOptions<TFieldValues, TResult, TValues>) {
  const [isPending, startTransition] = useTransition();

  function submitValues(values: TValues) {
    startTransition(async () => {
      const result = await submit(values);

      if (!result.success) {
        setServerErrors(form.setError, result.errors);
        return;
      }

      await onSuccess?.(result.data, values);

      if (closeOnSuccess) {
        onOpenChange(false);
      }
    });
  }

  return {
    handleSubmit: form.handleSubmit(submitValues),
    isPending,
    submitValues,
  };
}
