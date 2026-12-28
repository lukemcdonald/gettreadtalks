'use client';

import type { SpeakerListItem } from '@/features/speakers/types';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { useState } from 'react';
import { Controller } from 'react-hook-form';

import { Field, FieldError, FieldLabel } from '@/components/ui';
import { sortSpeakersByName } from '@/features/speakers/utils';

import { CreateSpeakerSheet } from '../create-speaker-sheet';
import { SpeakerCombobox } from './speaker-combobox';

interface SpeakerFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  speakers: SpeakerListItem[];
}

export function SpeakerField<T extends FieldValues>({
  control,
  name,
  speakers: initialSpeakers,
}: SpeakerFieldProps<T>) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [localSpeakers, setLocalSpeakers] = useState(initialSpeakers);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <>
          <Field invalid={fieldState.invalid} name={field.name}>
            <FieldLabel htmlFor={field.name}>Speaker</FieldLabel>
            <SpeakerCombobox
              field={field}
              fieldState={fieldState}
              onAddSpeaker={() => setIsSheetOpen(true)}
              speakers={sortSpeakersByName(localSpeakers)}
            />
            {!!fieldState.error?.message && (
              <FieldError match>{fieldState.error.message}</FieldError>
            )}
          </Field>
          <CreateSpeakerSheet
            onOpenChange={setIsSheetOpen}
            onSpeakerCreated={(newSpeaker) => {
              setLocalSpeakers((previous) => [...previous, newSpeaker]);
              field.onChange(newSpeaker._id);
              setIsSheetOpen(false);
            }}
            open={isSheetOpen}
          />
        </>
      )}
    />
  );
}
