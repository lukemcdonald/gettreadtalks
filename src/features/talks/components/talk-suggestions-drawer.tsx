'use client';

import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TopicListItem } from '@/features/topics/types';
import type { PathValue, UseFormReturn } from 'react-hook-form';

import { useState } from 'react';
import { useWatch } from 'react-hook-form';

import {
  Button,
  Checkbox,
  FormSheetBody,
  FormSheetShell,
} from '@/components/ui';
import { getSpeakerMatch } from '@/convex/model/speakers/nameMatch';
import { getSpeakerName } from '@/features/speakers/utils';
import { getVisibleTalkSuggestions } from '@/features/talks/components/talk-detail-suggestions';
import { formatTalkFormat } from '@/features/talks/utils';

interface SuggestionRow {
  apply?: (form: UseFormReturn<TalkFormData>) => void;
  key: string;
  label: string;
  value: string;
}

const SET_OPTIONS = { shouldDirty: true, shouldValidate: true };

function toFieldRow<Name extends 'format' | 'scripture' | 'title'>(
  name: Name,
  label: string,
  value: PathValue<TalkFormData, Name>,
  display = String(value)
): SuggestionRow {
  return {
    apply: ({ setValue }) => {
      setValue(name, value, SET_OPTIONS);
    },
    key: name,
    label,
    value: display,
  };
}

/** One row per suggestion for an empty field; an unmatched speaker has no `apply`. */
export function useTalkSuggestionRows({
  form,
  speakers,
  suggestions,
  topics,
}: {
  form: UseFormReturn<TalkFormData>;
  speakers: SpeakerListItem[];
  suggestions: TalkDetailSuggestions | null | undefined;
  topics: TopicListItem[];
}): SuggestionRow[] {
  const [format, scripture, speakerId, title, topicIds] = useWatch({
    control: form.control,
    name: ['format', 'scripture', 'speakerId', 'title', 'topicIds'],
  });
  const visible = getVisibleTalkSuggestions(suggestions, {
    format,
    scripture,
    speakerId,
    title,
    topicIds,
  });
  const rows: SuggestionRow[] = [];

  if (visible.title) {
    rows.push(toFieldRow('title', 'Title', visible.title));
  }

  const match = getSpeakerMatch(speakers, visible.speakerName ?? undefined);

  if (match) {
    const { speaker } = match;

    rows.push({
      apply: speaker
        ? ({ setValue }) => {
            setValue('speakerId', speaker._id, SET_OPTIONS);
          }
        : undefined,
      key: 'speaker',
      label: 'Speaker',
      value: speaker
        ? getSpeakerName(speaker)
        : `Found: ${match.name}. Pick or create the speaker.`,
    });
  }

  if (visible.scripture) {
    rows.push(toFieldRow('scripture', 'Scripture', visible.scripture));
  }

  if (visible.format) {
    rows.push(
      toFieldRow(
        'format',
        'Format',
        visible.format,
        formatTalkFormat(visible.format)
      )
    );
  }

  for (const topicId of visible.topicIds) {
    const topic = topics.find((item) => item._id === topicId);

    if (topic) {
      rows.push({
        apply: ({ getValues, setValue }) => {
          setValue(
            'topicIds',
            [...getValues('topicIds'), topicId],
            SET_OPTIONS
          );
        },
        key: topicId,
        label: 'Topic',
        value: topic.title,
      });
    }
  }

  return rows;
}

function SuggestionRows({
  form,
  onApplied,
  rows,
}: {
  form: UseFormReturn<TalkFormData>;
  onApplied: () => void;
  rows: SuggestionRow[];
}) {
  const [unticked, setUnticked] = useState<Set<string>>(() => new Set());
  const ticked = rows.filter((row) => row.apply && !unticked.has(row.key));

  function handleApply() {
    for (const row of ticked) {
      row.apply?.(form);
    }
    onApplied();
  }

  return (
    <FormSheetBody
      footer={
        <>
          <Button onClick={onApplied} type="button" variant="outline">
            Cancel
          </Button>
          <Button
            data-testid="talk-suggestions-apply"
            disabled={ticked.length === 0}
            onClick={handleApply}
            type="button"
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="flex flex-col divide-y">
        {rows.map((row) => (
          <label
            className="flex items-start gap-3 py-2"
            data-testid={`talk-suggestion-${row.key}`}
            key={row.key}
          >
            <Checkbox
              checked={Boolean(row.apply) && !unticked.has(row.key)}
              className="mt-0.5"
              disabled={!row.apply}
              onCheckedChange={(checked) => {
                const next = new Set(unticked);

                if (checked) {
                  next.delete(row.key);
                } else {
                  next.add(row.key);
                }
                setUnticked(next);
              }}
            />
            <span className="flex flex-col gap-0.5 text-sm">
              <span className="font-medium">{row.label}</span>
              <span className={row.apply ? undefined : 'text-muted-foreground'}>
                {row.value}
              </span>
            </span>
          </label>
        ))}
      </div>
    </FormSheetBody>
  );
}

export function TalkSuggestionsDrawer({
  form,
  onOpenChange,
  open,
  rows,
}: {
  form: UseFormReturn<TalkFormData>;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  rows: SuggestionRow[];
}) {
  return (
    <FormSheetShell
      onOpenChange={onOpenChange}
      open={open}
      testId="talk-suggestions-drawer"
      title="Review suggestions"
    >
      <SuggestionRows
        form={form}
        onApplied={() => {
          onOpenChange(false);
        }}
        rows={rows}
      />
    </FormSheetShell>
  );
}
