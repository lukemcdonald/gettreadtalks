/// <reference types="vitest/globals" />

import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TopicListItem } from '@/features/topics/types';
import type { UseFormReturn } from 'react-hook-form';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { getTalkCreateFormValues } from '@/features/talks/schemas/talk-form';
import { describe, expect, it, render, screen, within } from '@/test';

import {
  TalkSuggestionsDrawer,
  useTalkSuggestionRows,
} from './talk-suggestions-drawer';

const speakers = [
  { _id: 'speakers:owen', firstName: 'John', lastName: 'Owen' },
] as SpeakerListItem[];
const topics = [
  { _id: 'topics:grace', title: 'Grace' },
  { _id: 'topics:prayer', title: 'Prayer' },
] as TopicListItem[];

const READY = {
  format: 'lecture',
  scripture: 'Romans 8',
  speakerName: 'John Owen',
  status: 'ready',
  title: 'No Condemnation',
  topicIds: ['topics:grace', 'topics:prayer'],
} as TalkDetailSuggestions;

function renderDrawer({
  suggestions = READY,
  values = {},
}: {
  suggestions?: TalkDetailSuggestions;
  values?: Partial<TalkFormData>;
} = {}) {
  const captured: { form?: UseFormReturn<TalkFormData> } = {};

  function Harness() {
    const form = useForm<TalkFormData>({
      defaultValues: { ...getTalkCreateFormValues(), format: '', ...values },
    });
    const rows = useTalkSuggestionRows({
      form,
      speakers,
      suggestions,
      topics,
    });
    const [open, setOpen] = useState(true);

    captured.form = form;

    return (
      <TalkSuggestionsDrawer
        form={form}
        onOpenChange={setOpen}
        open={open}
        rows={rows}
      />
    );
  }

  const view = render(<Harness />);

  function getValues() {
    if (!captured.form) {
      throw new Error('Form not rendered');
    }

    return captured.form.getValues();
  }

  return { ...view, getValues };
}

function rowCheckbox(key: string) {
  return within(screen.getByTestId(`talk-suggestion-${key}`)).getByRole(
    'checkbox'
  );
}

describe('TalkSuggestionsDrawer', () => {
  it('leaves out topics already picked', () => {
    renderDrawer({
      values: { topicIds: ['topics:grace'] as TalkFormData['topicIds'] },
    });

    expect(screen.queryByTestId('talk-suggestion-topics:grace')).toBeNull();
    expect(screen.getByTestId('talk-suggestion-topics:prayer')).toBeVisible();
  });

  it('lists scripture alone when the title is filled', () => {
    renderDrawer({
      suggestions: { scripture: 'Romans 8', status: 'ready', title: 'Other' },
      values: { title: 'Typed title' },
    });

    expect(screen.queryByTestId('talk-suggestion-title')).toBeNull();
    expect(screen.getByTestId('talk-suggestion-scripture')).toBeVisible();
  });

  it('applies the ticked rows and leaves an unticked format empty', async () => {
    const { click, getValues } = renderDrawer();

    await click(rowCheckbox('format'));
    await click(screen.getByTestId('talk-suggestions-apply'));

    expect(getValues()).toMatchObject({
      format: '',
      scripture: 'Romans 8',
      speakerId: 'speakers:owen',
      title: 'No Condemnation',
      topicIds: ['topics:grace', 'topics:prayer'],
    });
    expect(screen.queryByTestId('talk-suggestions-drawer')).toBeNull();
  });

  it('shows an unmatched speaker it cannot tick', () => {
    renderDrawer({
      suggestions: { speakerName: 'Charles Spurgeon', status: 'ready' },
    });

    expect(screen.getByTestId('talk-suggestion-speaker')).toHaveTextContent(
      'Found: Charles Spurgeon. Pick or create the speaker.'
    );
    expect(rowCheckbox('speaker')).not.toBeChecked();
    expect(rowCheckbox('speaker')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('talk-suggestions-apply')).toBeDisabled();
  });

  it('closes on Cancel without applying the ticked rows', async () => {
    const { click, getValues } = renderDrawer();

    expect(rowCheckbox('title')).toBeChecked();

    await click(screen.getByRole('button', { name: 'Cancel' }));

    expect(getValues()).toMatchObject({ scripture: '', title: '' });
    expect(screen.queryByTestId('talk-suggestions-drawer')).toBeNull();
  });
});
