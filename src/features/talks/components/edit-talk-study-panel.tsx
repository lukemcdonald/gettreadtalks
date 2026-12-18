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
  Group,
  Textarea,
} from '@/components/ui';
import { Link } from '@/components/ui/link';
import { api } from '@/convex/_generated/api';
import { getMissingStudyTemplateHeadings } from '@/convex/model/talkFeatures/study/template';
import { shouldOpenTalkStudyPreview } from '@/features/talks/components/talk-generate-status';
import { TalkStudyContent } from '@/features/talks/components/talk-study-content';
import { talkFeatureFormSchema } from '@/features/talks/schemas/talk-study-form';

const EMPTY_STUDY_FEATURE: TalkFeatureFormData = { body: '' };
const talkFeatureResolver = zodResolver(
  talkFeatureFormSchema
) as Resolver<TalkFeatureFormData>;

function getTalkFeatureFormValues(feature: {
  body?: string;
}): TalkFeatureFormData {
  return { body: feature.body ?? EMPTY_STUDY_FEATURE.body };
}

function getStudyTemplateWarning(body: string) {
  const missingHeadings = getMissingStudyTemplateHeadings(body);

  if (!body.trim() || missingHeadings.length === 0) {
    return null;
  }

  return `Missing template headings: ${missingHeadings.join(', ')}.`;
}

/** Write and Preview change the view, not the study, so they stay above it. */
function StudyViewToggle({
  isEditing,
  onEditingChange,
}: {
  isEditing: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  return (
    <Group aria-label="Study view" className="self-end">
      <Button
        aria-pressed={isEditing}
        onClick={() => {
          onEditingChange(true);
        }}
        size="sm"
        type="button"
        variant={isEditing ? 'secondary' : 'outline'}
      >
        Write
      </Button>
      <Button
        aria-pressed={!isEditing}
        onClick={() => {
          onEditingChange(false);
        }}
        size="sm"
        type="button"
        variant={isEditing ? 'outline' : 'secondary'}
      >
        Preview
      </Button>
    </Group>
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

export function useTalkStudyEditorForm(feature: { body?: string } | null) {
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

type TalkStudyPanelState = ReturnType<typeof useTalkStudyPanelForm>;

export function EditTalkStudyPanel({
  study: { body, form, isEditing, setIsEditing },
}: {
  study: TalkStudyPanelState;
}) {
  return (
    <div className="flex flex-col gap-4" data-testid="edit-talk-study-panel">
      <FormError error={form.formState.errors.root} />
      <StudyViewToggle isEditing={isEditing} onEditingChange={setIsEditing} />
      <TalkStudyPanelBody
        body={body ?? ''}
        control={form.control}
        isEditing={isEditing}
      />
    </div>
  );
}

function getStudyLiveNote({
  hasStudy,
  isTalkPublished,
}: {
  hasStudy: boolean;
  isTalkPublished: boolean;
}) {
  if (!hasStudy) {
    return 'Not shown on the site.';
  }

  return isTalkPublished
    ? 'Live on the talk page.'
    : 'Goes live when the talk is published.';
}

export function TalkStudySection({
  hasStudy,
  hasUnsavedChanges = false,
  isTalkPublished,
  studyGuidePath,
}: {
  hasStudy: boolean;
  hasUnsavedChanges?: boolean;
  isTalkPublished: boolean;
  studyGuidePath?: string;
}) {
  return (
    <section aria-label="Study" className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">Study</h2>
      <p
        className="text-muted-foreground text-sm"
        data-testid="study-live-note"
      >
        {getStudyLiveNote({ hasStudy, isTalkPublished })}
      </p>
      {hasStudy && studyGuidePath ? (
        // The PDF reads the saved talk, so unsaved edits disable it. No prefetch: it would render the whole PDF.
        <Button
          className="self-start"
          disabled={hasUnsavedChanges}
          render={
            hasUnsavedChanges ? undefined : (
              <Link href={studyGuidePath} prefetch={false} target="_blank" />
            )
          }
          size="sm"
          variant="outline"
        >
          Preview PDF
        </Button>
      ) : null}
    </section>
  );
}
