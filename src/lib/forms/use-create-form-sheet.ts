import type { ActionResult } from '@/lib/forms/types';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { useEffect, useLayoutEffect, useTransition } from 'react';

import { setServerErrors } from '@/lib/forms/react-hook-form';

interface UseCreateFormSheetOptions<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
> {
  // oxlint-disable-next-line typescript/no-explicit-any -- matches react-hook-form's own context default
  form: UseFormReturn<TFieldValues, any, TValues>;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (data: TResult, values: TValues) => void;
  open: boolean;
  submit: (values: TValues) => Promise<ActionResult<TResult>>;
}

/**
 * Runs a form action in a transition, maps server errors onto the form, and
 * closes on success. The form clears whenever the sheet closes or unmounts.
 */
export function useCreateFormSheet<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
>({
  form,
  onOpenChange,
  onSuccess,
  open,
  submit,
}: UseCreateFormSheetOptions<TFieldValues, TResult, TValues>) {
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [form, open]);

  // Navigating away hides an open sheet with Activity instead of unmounting it.
  useLayoutEffect(() => () => form.reset(), [form]);

  function submitValues(values: TValues) {
    startTransition(async () => {
      const result = await submit(values);

      if (!result.success) {
        setServerErrors(form.setError, result.errors);
        return;
      }

      onSuccess?.(result.data, values);
      onOpenChange(false);
    });
  }

  return {
    handleSubmit: form.handleSubmit(submitValues),
    isPending,
  };
}
