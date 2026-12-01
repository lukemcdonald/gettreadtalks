'use client';

import type { UseFormSheetSubmitOptions } from '@/lib/forms/use-form-sheet-submit';
import type { FieldValues } from 'react-hook-form';

import { useEffect, useLayoutEffect } from 'react';

import { useFormSheetSubmit } from '@/lib/forms/use-form-sheet-submit';

interface UseCreateFormSheetOptions<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
> extends UseFormSheetSubmitOptions<TFieldValues, TResult, TValues> {
  open: boolean;
}

/** Form sheet submit that also clears the form whenever the sheet closes or unmounts. */
export function useCreateFormSheet<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
>({
  open,
  ...delegated
}: UseCreateFormSheetOptions<TFieldValues, TResult, TValues>) {
  const { form } = delegated;
  const { handleSubmit, isPending } = useFormSheetSubmit(delegated);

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
