'use client';

import type { api } from '@/convex/_generated/api';
import type { TalkSummaryFormData } from '@/features/talks/schemas/talk-study-form';
import type { FunctionReturnType } from 'convex/server';
import type { UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { Field, FieldError, FieldLabel, Textarea } from '@/components/ui';
import { getTalkSummaryEditorValue } from '@/features/talks/components/talk-generate-status';
import { talkSummaryFormSchema } from '@/features/talks/schemas/talk-study-form';

export function useTalkSummaryEditorForm(
  talk: {
    draftSummary?: string;
    summary?: string;
  } | null
) {
  return useForm<TalkSummaryFormData>({
    mode: 'onBlur',
    resetOptions: { keepDirtyValues: true },
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkSummaryFormSchema as any),
    values: {
      summary: getTalkSummaryEditorValue(talk),
    },
  });
}

// fallow-ignore-next-line complexity
export function useTalkSummaryForm({
  hasTranscriptPrefill = false,
  talk,
  transcript,
}: {
  hasTranscriptPrefill?: boolean;
  /** The live talk, `undefined` while it loads. */
  talk: { draftSummary?: string; summary?: string } | null | undefined;
  transcript:
    | FunctionReturnType<typeof api.talks.getTalkTranscript>
    | undefined;
}) {
  const form = useTalkSummaryEditorForm(talk ?? null);

  function getDirtySummary() {
    if (!form.formState.isDirty) {
      return;
    }

    return form.getValues().summary;
  }

  return {
    form,
    getDirtySummary,
    hasTranscript:
      transcript === undefined ? hasTranscriptPrefill : Boolean(transcript),
  };
}

export function TalkSummaryFields({
  form,
}: {
  form: UseFormReturn<TalkSummaryFormData>;
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <Field className="contents">
        <FieldLabel htmlFor="summary">Summary</FieldLabel>
      </Field>
      <Controller
        control={form.control}
        name="summary"
        render={({ field, fieldState }) => (
          <Field
            dirty={fieldState.isDirty}
            invalid={fieldState.invalid}
            name={field.name}
            touched={fieldState.isTouched}
          >
            <Textarea
              className="[&_[data-slot=textarea]]:field-sizing-fixed [&_[data-slot=textarea]]:min-h-40"
              rows={8}
              size="lg"
              {...field}
              aria-invalid={fieldState.invalid}
              data-testid="talk-summary-field"
              id={field.name}
            />
            {fieldState.error ? (
              <FieldError match>{fieldState.error.message}</FieldError>
            ) : null}
          </Field>
        )}
      />
    </div>
  );
}
