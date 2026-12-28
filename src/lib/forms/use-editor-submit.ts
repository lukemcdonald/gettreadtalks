'use client';

import type { ActionResult } from '@/lib/forms/types';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';

import { setServerErrors } from '@/lib/forms/react-hook-form';
import { reportUnexpectedError } from '@/services/errors';

interface UseEditorSubmitOptions<
  TFieldValues extends FieldValues,
  TResult,
  TValues extends FieldValues = TFieldValues,
> {
  // oxlint-disable-next-line typescript/no-explicit-any -- matches react-hook-form's own context default
  form: UseFormReturn<TFieldValues, any, TValues>;
  onSuccess?: (data: TResult, values: TValues) => void;
  submit: (values: TValues) => Promise<ActionResult<TResult>>;
}

/**
 * Makes `submitted` the form's saved values while keeping any edits made
 * since then as unsaved changes.
 */
export function resetToSubmittedValues<TFieldValues extends FieldValues>(
  // oxlint-disable-next-line typescript/no-explicit-any -- matches react-hook-form's own context default
  form: UseFormReturn<TFieldValues, any, any>,
  submitted: TFieldValues
) {
  const current = form.getValues();

  form.reset(submitted);

  for (const name of Object.keys(current) as Path<TFieldValues>[]) {
    const value = current[name];

    if (JSON.stringify(value) !== JSON.stringify(submitted[name])) {
      form.setValue(name, value, { shouldDirty: true });
    }
  }
}

/**
 * Runs a page editor's form action, maps server errors onto the form, and
 * on success makes the submitted values the saved baseline. A request that
 * fails outright shows a plain form error. Stays pending
 * through any navigation `onSuccess` starts. Resolves `true` on success.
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTransitioning, startTransition] = useTransition();

  async function submitValues(values: TValues) {
    const submitted = structuredClone(form.getValues());

    setIsSubmitting(true);

    const result = await submit(values)
      .catch((error: unknown) => {
        // A redirect from the action is not a failed save.
        unstable_rethrow(error);

        return {
          errors: { _form: reportUnexpectedError(error) },
          success: false as const,
        };
      })
      .finally(() => {
        setIsSubmitting(false);
      });

    if (!result.success) {
      setServerErrors(form.setError, result.errors);
      return false;
    }

    resetToSubmittedValues(form, submitted);
    startTransition(() => {
      onSuccess?.(result.data, values);
    });
    return true;
  }

  return {
    handleSubmit: form.handleSubmit(async (values) => {
      await submitValues(values);
    }),
    isPending: isSubmitting || isTransitioning,
    submitValues,
  };
}
