/// <reference types="vitest/globals" />

import type { FetchRepeatTalk } from './repeat-talk-warning';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';

import { useForm } from 'react-hook-form';

import { getTalkCreateFormValues } from '@/features/talks/schemas/talk-form';
import { act, describe, expect, it, render, screen, waitFor } from '@/test';

import { RepeatTalkWarning } from './repeat-talk-warning';

type RepeatTalk = NonNullable<Awaited<ReturnType<FetchRepeatTalk>>>;

const FIRST_URL = 'https://vimeo.com/285809609';
const SECOND_URL = 'https://youtu.be/nR-CIXXDvag';

const speaker = {
  _id: 'speakers:example' as SpeakerListItem['_id'],
  firstName: 'David',
  lastName: 'Platt',
  slug: 'david-platt',
};

const repeatTalk: RepeatTalk = {
  _id: 'talks:love' as TalkId,
  slug: 'the-risk-of-love',
  speakerId: speaker._id,
  status: 'published',
  title: 'The Risk of Love',
};

function Form({ fetchRepeatTalk }: { fetchRepeatTalk: FetchRepeatTalk }) {
  const { control, register } = useForm<TalkFormData>({
    defaultValues: { ...getTalkCreateFormValues(), mediaUrl: FIRST_URL },
  });

  return (
    <>
      <input aria-label="Media URL" {...register('mediaUrl')} />
      <RepeatTalkWarning
        control={control}
        fetchRepeatTalk={fetchRepeatTalk}
        speakers={[speaker]}
      />
    </>
  );
}

describe('RepeatTalkWarning', () => {
  it.each([
    {
      href: '/talks/david-platt/the-risk-of-love',
      name: 'a published talk to its public page',
      talk: {},
      title: 'The Risk of Love',
    },
    {
      href: '/manage/talks/talks:love',
      name: 'a draft to its edit page',
      talk: { status: 'draft' as const },
      title: 'The Risk of Love',
    },
    {
      href: '/manage/talks/talks:love',
      name: 'a published talk without a speaker to its edit page',
      talk: { speakerId: undefined },
      title: 'The Risk of Love',
    },
    {
      href: '/manage/talks/talks:love',
      name: 'an untitled draft to its edit page',
      talk: { status: 'draft' as const, title: '' },
      title: 'Untitled talk',
    },
  ])('links $name in a new tab', async ({ href, talk, title }) => {
    render(
      <Form
        fetchRepeatTalk={() => Promise.resolve({ ...repeatTalk, ...talk })}
      />
    );

    const link = await screen.findByRole('link', { name: title });

    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows nothing when the check fails', async () => {
    let checks = 0;

    render(
      <Form
        fetchRepeatTalk={() => {
          checks += 1;
          return Promise.reject(new Error('Connection lost'));
        }}
      />
    );

    await waitFor(() => {
      expect(checks).toBe(1);
    });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('follows the current link and ignores a late answer for an old one', async () => {
    const first = Promise.withResolvers<RepeatTalk | null>();
    const checked: string[] = [];
    const { clear, type } = render(
      <Form
        fetchRepeatTalk={async ({ mediaUrl }) => {
          checked.push(mediaUrl);

          return mediaUrl === FIRST_URL
            ? await first.promise
            : { ...repeatTalk, title: 'Second' };
        }}
      />
    );
    const input = screen.getByLabelText('Media URL');

    await waitFor(() => {
      expect(checked).toEqual([FIRST_URL]);
    });
    await clear(input);
    await type(input, SECOND_URL);
    expect(await screen.findByRole('link', { name: 'Second' })).toBeVisible();
    expect(checked).toEqual([FIRST_URL, SECOND_URL]);

    await act(async () => {
      first.resolve({ ...repeatTalk, title: 'First' });
      await first.promise;
    });
    expect(screen.getByRole('link', { name: 'Second' })).toBeVisible();

    await type(input, '?t=1');
    expect(screen.queryByTestId('repeat-talk-warning')).toBeNull();
  });
});
