'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerId, SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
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
  YouTubeTitleLookupStatus,
  useYouTubeTitleLookup,
} from '@/features/talks/components/youtube-title-lookup';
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
  onSpeakerCreated?: (speakerId: SpeakerId) => void;
  speakers: SpeakerListItem[];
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
  onSpeakerCreated,
  speakers,
  topics,
}: TalkFormFieldsProps) {
  const { control, setValue } = form;
  const titleLookup = useYouTubeTitleLookup(form);
  const status = useWatch({
    control,
    name: 'status',
  });

  return (
    <div className="space-y-4">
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
          onDismiss={titleLookup.handleDismissSuggestion}
          onUse={titleLookup.handleUseSuggestion}
          value={titleLookup.suggestedTitle}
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

      <div className="space-y-2">
        <UrlField
          control={control}
          label="Media URL"
          name="mediaUrl"
          placeholder="https://example.com/audio.mp3"
          required
        />
        <YouTubeTitleLookupStatus lookup={titleLookup} />
      </div>

      <TextField
        control={control}
        label="Scripture"
        name="scripture"
        placeholder="Romans 8:28"
      />

      <SelectField
        control={control}
        label="Format"
        name="format"
        options={formatOptions}
      />

      <TopicField control={control} name="topicIds" topics={topics} />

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
