'use client';

import type { TopicId, TopicListItem } from '@/features/topics/types';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { Controller } from 'react-hook-form';

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxValue,
  Field,
  FieldError,
  FieldLabel,
} from '@/components/ui';

interface TopicOption {
  label: string;
  value: TopicId;
}

interface TopicComboboxProps {
  fieldName: string;
  invalid: boolean;
  onChange: (topicIds: TopicId[]) => void;
  options: TopicOption[];
  topicIds?: TopicId[];
}

function TopicCombobox({
  fieldName,
  invalid,
  onChange,
  options,
  topicIds,
}: TopicComboboxProps) {
  return (
    <Combobox
      filter={(option: TopicOption, query: string) =>
        option.label.toLowerCase().includes(query.toLowerCase())
      }
      itemToStringLabel={(option: TopicOption) => option.label}
      items={options}
      multiple
      onValueChange={(selected: TopicOption[] | null) => {
        onChange((selected ?? []).map((option) => option.value));
      }}
      value={options.filter((option) => topicIds?.includes(option.value))}
    >
      <ComboboxChips>
        <ComboboxValue>
          {(selected: TopicOption[]) => (
            <>
              {selected.map((option) => (
                <ComboboxChip aria-label={option.label} key={option.value}>
                  {option.label}
                </ComboboxChip>
              ))}
              <ComboboxChipsInput
                aria-invalid={invalid}
                id={fieldName}
                placeholder={
                  selected.length > 0 ? undefined : 'Search topics...'
                }
                size="lg"
              />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>

      <ComboboxPopup>
        <ComboboxEmpty>No topics found.</ComboboxEmpty>
        <ComboboxList>
          {(option: TopicOption) => (
            <ComboboxItem key={option.value} value={option}>
              {option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}

interface TopicFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  topics: TopicListItem[];
}

export function TopicField<T extends FieldValues>({
  control,
  name,
  topics,
}: TopicFieldProps<T>) {
  const options = topics
    .map((topic) => ({ label: topic.title, value: topic._id }))
    .toSorted((a, b) => a.label.localeCompare(b.label));

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field invalid={fieldState.invalid} name={field.name}>
          <FieldLabel htmlFor={field.name}>Topics</FieldLabel>
          <TopicCombobox
            fieldName={field.name}
            invalid={fieldState.invalid}
            onChange={(topicIds) => {
              field.onChange(topicIds);
            }}
            options={options}
            topicIds={field.value}
          />
          {!!fieldState.error?.message && (
            <FieldError match>{fieldState.error.message}</FieldError>
          )}
        </Field>
      )}
    />
  );
}
