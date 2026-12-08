'use client';

import type { TalkFeatureFormData } from '@/features/talks/schemas/talk-study-form';
import type { TalkFeature, TalkId } from '@/features/talks/types';
import type { Control, Resolver } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import {
  Button,
  Field,
  FieldError,
  FormError,
  Textarea,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { getMissingStudyTemplateHeadings } from '@/convex/model/talkFeatures/study/template';
import { StudyStatusSelect } from '@/features/talks/components/study-status-select';
import { shouldOpenTalkStudyPreview } from '@/features/talks/components/talk-generate-status';
import { TalkStudyContent } from '@/features/talks/components/talk-study-content';
import { TalkStudyGenerate } from '@/features/talks/components/talk-study-generate';
import { talkFeatureFormSchema } from '@/features/talks/schemas/talk-study-form';

const EMPTY_STUDY_FEATURE: TalkFeatureFormData = {
  body: '',
  status: 'draft',
};
const talkFeatureResolver = zodResolver(
  talkFeatureFormSchema
) as Resolver<TalkFeatureFormData>;

function getTalkFeatureFormValues(feature: {
  body?: string;
  status?: TalkFeatureFormData['status'];
}): TalkFeatureFormData {
  return {
    body: feature.body ?? EMPTY_STUDY_FEATURE.body,
    status: feature.status ?? EMPTY_STUDY_FEATURE.status,
  };
}

function getStudyTemplateWarning(body: string) {
  const missingHeadings = getMissingStudyTemplateHeadings(body);

  if (!body.trim() || missingHeadings.length === 0) {
    return null;
  }

  return `Missing template headings: ${missingHeadings.join(', ')}.`;
}

function TalkStudyToolbar({
  canGenerate,
  hasTranscript,
  isEditing,
  onGenerated,
  onToggleEditing,
  talkId,
}: {
  canGenerate: boolean;
  hasTranscript: boolean;
  isEditing: boolean;
  onGenerated: () => void;
  onToggleEditing: () => void;
  talkId: TalkId;
}) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <TalkStudyGenerate
        canGenerate={canGenerate}
        hasTranscript={hasTranscript}
        onGenerated={onGenerated}
        talkId={talkId}
      />
      <Button
        className="shrink-0"
        onClick={onToggleEditing}
        size="sm"
        type="button"
        variant="outline"
      >
        {isEditing ? 'Done' : 'Edit'}
      </Button>
    </div>
  );
}

export function TalkStudyBodyField({
  control,
  warningText,
}: {
  control: Control<TalkFeatureFormData>;
  warningText: string | null;
}) {
  return (
    <Controller
      control={control}
      name="body"
      render={({ field, fieldState }) => (
        <Field
          className="min-h-0 w-full flex-1"
          dirty={fieldState.isDirty}
          invalid={fieldState.invalid}
          name={field.name}
          touched={fieldState.isTouched}
        >
          <Textarea
            className="grid min-h-40 w-full min-w-0 flex-1 grid-cols-1 grid-rows-1 sm:min-h-64 [&_[data-slot=textarea]]:field-sizing-fixed [&_[data-slot=textarea]]:h-full [&_[data-slot=textarea]]:min-h-0 [&_[data-slot=textarea]]:min-w-0 [&_[data-slot=textarea]]:resize-none"
            size="lg"
            {...field}
            aria-invalid={fieldState.invalid}
            aria-label="Study"
            data-testid="talk-study-field"
            id={field.name}
          />
          {fieldState.error ? (
            <FieldError match>{fieldState.error.message}</FieldError>
          ) : null}
          {warningText ? (
            <p
              className="text-muted-foreground text-sm"
              data-testid="study-template-warning"
            >
              {warningText}
            </p>
          ) : null}
        </Field>
      )}
    />
  );
}

function TalkStudyPanelBody({
  body,
  control,
  isEditing,
}: {
  body: string;
  control: Control<TalkFeatureFormData>;
  isEditing: boolean;
}) {
  if (isEditing) {
    return (
      <TalkStudyBodyField
        control={control}
        warningText={getStudyTemplateWarning(body)}
      />
    );
  }

  return <TalkStudyContent body={body} />;
}

export function useTalkStudyEditorForm(
  feature: {
    body?: string;
    status?: TalkFeatureFormData['status'];
  } | null
) {
  return useForm<TalkFeatureFormData>({
    mode: 'onBlur',
    resetOptions: { keepDirtyValues: true },
    resolver: talkFeatureResolver,
    values: getTalkFeatureFormValues(feature ?? EMPTY_STUDY_FEATURE),
  });
}

export function useTalkStudyPanelForm({
  initialFeature,
  talkId,
}: {
  initialFeature?: TalkFeature | null;
  talkId: TalkId;
}) {
  const liveFeature = useQuery(api.talkFeatures.getTalkFeature, {
    kind: 'study',
    talkId,
  });
  const feature = liveFeature === undefined ? initialFeature : liveFeature;
  const hadBody = useRef(Boolean(initialFeature?.body?.trim()));
  const [isEditing, setIsEditing] = useState(!initialFeature?.body?.trim());
  const form = useTalkStudyEditorForm(feature ?? null);
  const body = useWatch({
    control: form.control,
    name: 'body',
  });
  const hasBody = Boolean(feature?.body?.trim());

  useEffect(() => {
    if (
      shouldOpenTalkStudyPreview({
        hadBody: hadBody.current,
        hasBody,
        isDirty: form.formState.isDirty,
      })
    ) {
      setIsEditing(false);
    }

    hadBody.current = hasBody;
  }, [form.formState.isDirty, hasBody]);

  return {
    body,
    feature,
    form,
    isEditing,
    setIsEditing,
  };
}

export type TalkStudyPanelState = ReturnType<typeof useTalkStudyPanelForm>;

export function EditTalkStudyPanel({
  canGenerate,
  hasTranscript,
  study: { body, feature, form, isEditing, setIsEditing },
  talkId,
}: {
  canGenerate: boolean;
  hasTranscript: boolean;
  study: TalkStudyPanelState;
  talkId: TalkId;
}) {
  return (
    <div className="flex flex-col gap-4" data-testid="edit-talk-study-panel">
      <FormError error={form.formState.errors.root} />
      {/* Publish publishes the study; this select is how it returns to Draft. */}
      {feature?.status === 'published' ? (
        <div className="self-start">
          <StudyStatusSelect control={form.control} name="status" />
        </div>
      ) : null}
      <TalkStudyToolbar
        canGenerate={canGenerate}
        hasTranscript={hasTranscript}
        isEditing={isEditing}
        onGenerated={() => {
          setIsEditing(false);
        }}
        onToggleEditing={() => {
          setIsEditing((current) => !current);
        }}
        talkId={talkId}
      />
      <TalkStudyPanelBody
        body={body ?? ''}
        control={form.control}
        isEditing={isEditing}
      />
    </div>
  );
}
