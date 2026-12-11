'use client';

import type { TalkFeatureFormData } from '@/features/talks/schemas/talk-study-form';
import type { TalkFeature, TalkId } from '@/features/talks/types';
import type { Control, Resolver } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { ActionsGroup } from '@/components/actions-group';
import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import {
  Button,
  ConfirmDialog,
  Field,
  FieldError,
  FormError,
  Group,
  Textarea,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { getMissingStudyTemplateHeadings } from '@/convex/model/talkFeatures/study/template';
import { shouldOpenTalkStudyPreview } from '@/features/talks/components/talk-generate-status';
import { TalkStudyContent } from '@/features/talks/components/talk-study-content';
import { useTalkStudyGenerate } from '@/features/talks/components/talk-study-generate';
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

function formatStudyLiveNote({
  isStudyPublished,
  isTalkPublished,
}: {
  isStudyPublished: boolean;
  isTalkPublished: boolean;
}) {
  if (!isStudyPublished) {
    return 'Not shown on the site.';
  }

  return isTalkPublished
    ? 'Live on the talk page.'
    : 'Goes live when the talk is published.';
}

export function TalkStudySection({
  canGenerate,
  hasTranscript,
  isSaving,
  isTalkPublished,
  isUpdatingStatus,
  onStatusChange,
  study: { body, feature, setIsEditing },
  talkId,
}: {
  canGenerate: boolean;
  hasTranscript: boolean;
  isSaving: boolean;
  isTalkPublished: boolean;
  isUpdatingStatus: boolean;
  onStatusChange: (status: TalkFeatureFormData['status']) => void;
  study: TalkStudyPanelState;
  talkId: TalkId;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const generate = useTalkStudyGenerate({
    canGenerate,
    hasTranscript,
    onGenerated: () => {
      setIsEditing(false);
    },
    talkId,
  });
  const isStudyPublished = feature?.status === 'published';
  const hasBody = Boolean(body?.trim());
  // Generating replaces what is saved or typed, so either one needs a confirm.
  const hasStudy = hasBody || Boolean(feature?.body?.trim());

  return (
    <section aria-label="Study" className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        Study <ManageStatusBadge status={feature?.status ?? 'draft'} />
      </h2>
      <ActionsGroup
        className="w-full"
        menuItems={[
          {
            description: hasStudy ? 'Replaces the current study' : undefined,
            disabled: generate.isDisabled,
            label: hasStudy ? 'Generate again' : 'Generate study',
            onClick: () => {
              if (hasStudy) {
                setConfirmOpen(true);
              } else {
                generate.handleGenerate();
              }
            },
          },
        ]}
        primaryAction={{
          disabled:
            !(isStudyPublished || hasBody) || generate.isPending || isSaving,
          label: isStudyPublished ? 'Unpublish study' : 'Publish study',
          loading: isUpdatingStatus,
          onClick: () => {
            onStatusChange(isStudyPublished ? 'draft' : 'published');
          },
          testId: 'study-publish',
          variant: 'outline',
        }}
      />
      <p
        className="text-muted-foreground text-sm"
        data-testid="study-live-note"
      >
        {formatStudyLiveNote({ isStudyPublished, isTalkPublished })}
      </p>
      {generate.statusText ? (
        <p
          aria-live="polite"
          className="text-muted-foreground text-sm"
          data-testid="generate-study-status"
        >
          {generate.statusText}
        </p>
      ) : null}
      <ConfirmDialog
        confirmLabel="Generate again"
        description="This replaces the current study with a new draft."
        onConfirm={() => {
          setConfirmOpen(false);
          generate.handleGenerate();
        }}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        title="Generate the study again?"
      />
    </section>
  );
}
