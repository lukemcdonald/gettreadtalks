'use client';

import type { api } from '@/convex/_generated/api';
import type { TalkSummaryFormData } from '@/features/talks/schemas/talk-study-form';
import type { FunctionReturnType } from 'convex/server';
import type { UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { TriangleAlertIcon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Field,
  FieldError,
  FieldLabel,
  Textarea,
} from '@/components/ui';
import { talkSummaryFormSchema } from '@/features/talks/schemas/talk-study-form';

export function useTalkSummaryEditorForm(talk: { summary?: string } | null) {
  return useForm<TalkSummaryFormData>({
    mode: 'onBlur',
    resetOptions: { keepDirtyValues: true },
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkSummaryFormSchema as any),
    values: {
      summary: talk?.summary ?? '',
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
  talk: { summary?: string } | null | undefined;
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
  flags,
  form,
}: {
  flags?: string[];
  form: UseFormReturn<TalkSummaryFormData>;
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <Field className="contents">
        <FieldLabel htmlFor="summary">Summary</FieldLabel>
      </Field>
      {flags?.length ? (
        <Alert data-testid="talk-summary-flags" role="none" variant="warning">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>The AI asked for a check of this summary</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-4">
              {flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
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
