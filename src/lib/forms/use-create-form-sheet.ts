'use client';

import type { ActionResult } from '@/lib/forms/types';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { useEffect, useLayoutEffect, useTransition } from 'react';

import { setServerErrors } from '@/lib/forms/react-hook-form';

interface UseCreateFormSheetOptions<TFieldValues extends FieldValues, TResult> {
  closeOnSuccess?: boolean;
  form: UseFormReturn<TFieldValues>;
  onOpenChange: (open: boolean) => void;
  onSuccess: (data: TResult, values: TFieldValues) => void | Promise<void>;
  open: boolean;
  submit: (values: TFieldValues) => Promise<ActionResult<TResult>>;
}

export function useCreateFormSheet<TFieldValues extends FieldValues, TResult>({
  closeOnSuccess = true,
  form,
  onOpenChange,
  onSuccess,
  open,
  submit,
}: UseCreateFormSheetOptions<TFieldValues, TResult>) {
  const [isPending, startTransition] = useTransition();

  const handleSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await submit(values);

      if (!result.success) {
        setServerErrors(form.setError, result.errors);
        return;
      }

      await onSuccess(result.data, values);

      if (closeOnSuccess) {
        onOpenChange(false);
      }
    });
  });

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [form, open]);

  // Route sheets stay `open`; navigating away hides them with Activity instead of unmounting.
  useLayoutEffect(() => () => form.reset(), [form]);

  return {
    handleSubmit,
    isPending,
  };
}
