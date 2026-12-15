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
  PublicPathLink,
  SelectField,
  TextField,
  UrlField,
} from '@/components/ui';
import { talkFormats } from '@/convex/model/talks/validators';
import { CollectionSelectField } from '@/features/collections/components/collection-select-field';
import { SpeakerField } from '@/features/speakers/components/speaker-field';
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
  /** Set once published; shown under Slug. */
  publicPath?: string;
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
  publicPath,
  speakers,
  topics,
}: TalkFormFieldsProps) {
  const { control, setValue } = form;

  return (
    <div className="space-y-4">
      <TextField
        control={control}
        label="Title"
        name="title"
        placeholder="The Gospel of Grace"
      />

      <TextField
        control={control}
        description={
          publicPath ? <PublicPathLink path={publicPath} /> : undefined
        }
        label="Slug"
        name="slug"
      />

      <SpeakerField
        control={control}
        label="Speaker"
        name="speakerId"
        onSpeakerCreated={onSpeakerCreated}
        speakers={speakers}
      />

      <UrlField
        control={control}
        label="Media URL"
        name="mediaUrl"
        placeholder="https://example.com/audio.mp3"
        required
      />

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

      <DateField
        control={control}
        data-testid="publish-date"
        label="Publish date"
        name="publishedAt"
      />

      <FeaturedField control={control} name="featured" />
    </div>
  );
}
