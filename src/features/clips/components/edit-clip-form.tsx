'use client';

import type { ClipFormData } from '../schemas/clip-form';
import type { destroyClipAction as DestroyClipAction } from '@/features/clips/actions/destroy-clip';
import type { publishClipAction as PublishClipAction } from '@/features/clips/actions/publish-clip';
import type { unpublishClipAction as UnpublishClipAction } from '@/features/clips/actions/unpublish-clip';
import type { updateClipAction as UpdateClipAction } from '@/features/clips/actions/update-clip';
import type { ClipId } from '@/features/clips/types';
import type { SpeakerId, SpeakerListItem } from '@/features/speakers/types';
import type { TalkId, TalkListItem } from '@/features/talks/types';
import type { StatusType } from '@/lib/entities/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { ContentActionsGroup } from '@/components/actions-group';
import {
  EntityEditorForm,
  getEditorSaveState,
} from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { buildClipPath } from '@/features/clips/utils';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';
import { reportUnexpectedError } from '@/services/errors';

import { clipFormSchema } from '../schemas/clip-form';
import { ClipFormFields } from './clip-form-fields';

interface EditClipFormProps {
  clip: {
    _id: ClipId;
    description?: string;
    mediaUrl: string;
    slug: string;
    speakerId?: SpeakerId;
    status?: StatusType;
    talkId?: TalkId;
    title: string;
  };
  destroyClipAction: typeof DestroyClipAction;
  /** False for a draft, and for a published clip whose talk is a draft. */
  isPublic: boolean;
  publishClipAction: typeof PublishClipAction;
  speakers: SpeakerListItem[];
  talks: TalkListItem[];
  unpublishClipAction: typeof UnpublishClipAction;
  updateClipAction: typeof UpdateClipAction;
}

export function EditClipForm({
  clip,
  destroyClipAction,
  isPublic,
  publishClipAction,
  speakers,
  talks,
  unpublishClipAction,
  updateClipAction,
}: EditClipFormProps) {
  const isPublished = clip.status === 'published';
  const publicPath = isPublic ? buildClipPath(clip) : undefined;
  const form = useForm<ClipFormData>({
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(clipFormSchema as any),
    values: {
      description: clip.description ?? '',
      mediaUrl: clip.mediaUrl,
      speakerId: clip.speakerId,
      talkId: clip.talkId,
      title: clip.title,
    },
  });
  const [isPublishing, setIsPublishing] = useState(false);
  const { isPending, submitValues } = useEditorSubmit({
    form,
    submit: (data) => updateClipAction(data, clip._id),
  });

  const handleSave = form.handleSubmit(async (values) => {
    if (await submitValues(values)) {
      toastManager.add({ title: 'Saved', type: 'success' });
    }
  });

  // Edits save as a draft first, so a failed save never puts half of them live.
  const handlePublish = form.handleSubmit(async (values) => {
    if (!values.title) {
      form.setError(
        'title',
        { message: 'Title is required to publish', type: 'required' },
        { shouldFocus: true }
      );
      return;
    }

    if (form.formState.isDirty && !(await submitValues(values))) {
      return;
    }

    setIsPublishing(true);

    let published = false;

    try {
      const result = await publishClipAction(clip._id);

      published = result.success;
    } catch (error) {
      reportUnexpectedError(error);
    }

    setIsPublishing(false);
    toastManager.add(
      published
        ? { title: 'Published', type: 'success' }
        : { title: 'Failed to publish clip', type: 'error' }
    );
  });

  // Taking the clip down never waits on edits that fail validation.
  async function handleUnpublish() {
    const result = await unpublishClipAction(clip._id);

    if (result.success && form.formState.isDirty && (await form.trigger())) {
      await submitValues(form.getValues());
    }

    return result;
  }

  return (
    <EntityEditorForm
      actions={
        <ContentActionsGroup
          additionalActions={[
            {
              disabled: isPending || isPublishing,
              hidden: isPublished,
              label: 'Save draft',
              onClick: handleSave,
            },
          ]}
          className="w-full"
          content={clip}
          contentType="clip"
          listUrl={ADMIN_LIST_PATHS.clips}
          onDeleteAction={() => destroyClipAction(clip._id)}
          onUnpublishAction={handleUnpublish}
          primaryAction={{
            label: isPublished ? 'Save' : 'Publish',
            loading: isPending || isPublishing,
            onClick: isPublished ? handleSave : handlePublish,
            saveState: getEditorSaveState({
              isDirty: form.formState.isDirty,
              isPending,
            }),
            testId: 'editor-save',
          }}
          viewUrl={publicPath}
        />
      }
      entity="clips"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSave}
      status={clip.status}
      testId="clip-editor"
      title={clip.title || 'Untitled clip'}
    >
      <ClipFormFields
        control={form.control}
        publicPath={publicPath}
        speakers={speakers}
        talks={talks}
      />
    </EntityEditorForm>
  );
}
