'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerId, SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';
import type { TopicListItem } from '@/features/topics/types';
import type { Control, UseFormReturn, UseFormSetValue } from 'react-hook-form';

import { useEffect } from 'react';
import { Controller, useWatch } from 'react-hook-form';

import {
  DateField,
  FeaturedField,
  NumberField,
  SelectField,
  TextField,
  UrlField,
} from '@/components/ui';
import { talkFormats } from '@/convex/model/talks/validators';
import { CollectionSelectField } from '@/features/collections/components/collection-select-field';
import { SpeakerField } from '@/features/speakers/components/speaker-field';
import { FieldSuggestion } from '@/features/talks/components/field-suggestion';
import {
  SuggestTalkDetailsButton,
  useTalkDetailSuggestions,
} from '@/features/talks/components/suggest-talk-details-button';
import { formatTalkFormat } from '@/features/talks/utils';
import { TopicField } from '@/features/topics/components/topic-field';

const formatOptions = [
  { label: 'None', value: '' },
  ...talkFormats.map((format) => ({
    label: formatTalkFormat(format),
    value: format,
  })),
];

interface TalkCollectionFieldsProps {
  collections: CollectionListItem[];
  control: Control<TalkFormData>;
  setValue: UseFormSetValue<TalkFormData>;
}

interface TalkFormFieldsProps {
  collections: CollectionListItem[];
  form: UseFormReturn<TalkFormData>;
  hasTranscript: boolean;
  onSpeakerCreated?: (speakerId: SpeakerId) => void;
  speakers: SpeakerListItem[];
  talkId: TalkId;
  topics: TopicListItem[];
}

function TalkCollectionFields({
  collections,
  control,
  setValue,
}: TalkCollectionFieldsProps) {
  const [collectionId, collectionOrder] = useWatch({
    control,
    name: ['collectionId', 'collectionOrder'],
  });

  useEffect(() => {
    if (collectionId || collectionOrder === undefined) {
      return;
    }

    setValue('collectionOrder', undefined, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }, [collectionId, collectionOrder, setValue]);

  return (
    <>
      <Controller
        control={control}
        name="collectionId"
        render={({ field }) => (
          <CollectionSelectField
            collections={collections}
            onValueChange={(value) => {
              field.onChange(value);
            }}
            value={field.value}
          />
        )}
      />
      {collectionId ? (
        <NumberField
          control={control}
          label="Collection Order"
          name="collectionOrder"
        />
      ) : null}
    </>
  );
}

export function TalkFormFields({
  collections,
  form,
  hasTranscript,
  onSpeakerCreated,
  speakers,
  talkId,
  topics,
}: TalkFormFieldsProps) {
  const { control, setValue } = form;
  const details = useTalkDetailSuggestions(form, talkId);
  const { visible } = details;
  const status = useWatch({
    control,
    name: 'status',
  });

  return (
    <div className="space-y-4">
      <SuggestTalkDetailsButton
        hasNewSuggestions={Boolean(
          visible.format ||
          visible.scripture ||
          visible.title ||
          visible.topicIds.length > 0
        )}
        hasTranscript={hasTranscript}
        suggestions={details.suggestions}
        talkId={talkId}
      />

      <div className="space-y-2">
        <TextField
          control={control}
          label="Title"
          name="title"
          placeholder="The Gospel of Grace"
          required
        />
        <FieldSuggestion
          label="title"
          onDismiss={() => {
            details.handleDismiss('title');
          }}
          onUse={details.handleUseTitle}
          value={visible.title}
        />
      </div>

      <TextField
        control={control}
        description="Changing this will change the talk URL"
        label="Slug"
        name="slug"
      />

      <SpeakerField
        control={control}
        label="Speaker"
        name="speakerId"
        onSpeakerCreated={onSpeakerCreated}
        required
        speakers={speakers}
      />

      <UrlField
        control={control}
        label="Media URL"
        name="mediaUrl"
        placeholder="https://example.com/audio.mp3"
        required
      />

      <div className="space-y-2">
        <TextField
          control={control}
          label="Scripture"
          name="scripture"
          placeholder="Romans 8:28"
        />
        <FieldSuggestion
          label="scripture"
          onDismiss={() => {
            details.handleDismiss('scripture');
          }}
          onUse={details.handleUseScripture}
          value={visible.scripture}
        />
      </div>

      <div className="space-y-2">
        <SelectField
          control={control}
          label="Format"
          name="format"
          options={formatOptions}
        />
        <FieldSuggestion
          label="format"
          onDismiss={() => {
            details.handleDismiss('format');
          }}
          onUse={details.handleUseFormat}
          value={visible.format ? formatTalkFormat(visible.format) : null}
        />
      </div>

      <div className="space-y-2">
        <TopicField control={control} name="topicIds" topics={topics} />
        {visible.topicIds.map((topicId) => {
          const topic = topics.find((item) => item._id === topicId);

          return topic ? (
            <FieldSuggestion
              key={topicId}
              label={`topic ${topic.title}`}
              onDismiss={() => {
                details.handleDismiss(topicId);
              }}
              onUse={() => {
                details.handleUseTopic(topicId);
              }}
              value={topic.title}
            />
          ) : null;
        })}
      </div>

      <TalkCollectionFields
        collections={collections}
        control={control}
        setValue={setValue}
      />

      {status === 'published' ? (
        <DateField
          control={control}
          data-testid="publish-date"
          description="Defaults to today when first published. Cannot be in the future."
          label="Publish date"
          name="publishedAt"
        />
      ) : null}

      <FeaturedField control={control} name="featured" />
    </div>
  );
}
