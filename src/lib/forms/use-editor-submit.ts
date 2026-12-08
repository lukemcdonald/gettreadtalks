'use client';

import type { ActionResult } from '@/lib/forms/types';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { useTransition } from 'react';

import { setServerErrors } from '@/lib/forms/react-hook-form';

interface UseEditorSubmitOptions<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
> {
  // oxlint-disable-next-line typescript/no-explicit-any -- matches react-hook-form's own context default
  form: UseFormReturn<TFieldValues, any, TValues>;
  onSuccess?: (data: TResult, values: TValues) => void | Promise<void>;
  submit: (values: TValues) => Promise<ActionResult<TResult>>;
}

/**
 * Runs a page editor's form action in a transition, maps server errors onto
 * the form, and resets it to the saved values on success. Resolves `true`
 * when the save succeeded.
 */
export function useEditorSubmit<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
>({
  form,
  onSuccess,
  submit,
}: UseEditorSubmitOptions<TFieldValues, TResult, TValues>) {
  const [isPending, startTransition] = useTransition();

  function submitValues(values: TValues) {
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await submit(values);

        if (!result.success) {
          setServerErrors(form.setError, result.errors);
          resolve(false);
          return;
        }

        form.reset(form.getValues());
        await onSuccess?.(result.data, values);
        resolve(true);
      });
    });
  }

  return {
    handleSubmit: form.handleSubmit(async (values) => {
      await submitValues(values);
    }),
    isPending,
    submitValues,
  };
}
