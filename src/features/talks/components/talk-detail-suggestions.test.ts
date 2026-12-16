import type { Id } from '@/convex/_generated/dataModel';
import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';

import { describe, expect, it } from 'vitest';

import { getVisibleTalkSuggestions } from './talk-detail-suggestions';

const GRACE = 'topic_grace' as Id<'topics'>;
const PRAYER = 'topic_prayer' as Id<'topics'>;

const READY: TalkDetailSuggestions = {
  format: 'lecture',
  scripture: 'Romans 8',
  speakerName: 'John Owen',
  status: 'ready',
  title: 'No Condemnation',
  topicIds: [GRACE, PRAYER],
};

const EMPTY_FORM = {
  format: '' as const,
  scripture: '',
  speakerId: undefined,
  title: '',
  topicIds: [],
};

describe('getVisibleTalkSuggestions', () => {
  it('lists only the empty fields', () => {
    const visible = getVisibleTalkSuggestions(READY, {
      ...EMPTY_FORM,
      format: 'sermon',
      speakerId: 'speaker_1' as Id<'speakers'>,
      title: 'Untitled',
    });

    expect(visible).toMatchObject({
      format: null,
      scripture: 'Romans 8',
      speakerName: null,
      title: null,
    });
  });

  it('hides a suggestion for a filled scripture', () => {
    expect(
      getVisibleTalkSuggestions(READY, { ...EMPTY_FORM, scripture: 'John 3' })
        .scripture
    ).toBeNull();
  });

  it('treats a whitespace-only title as empty and trims the suggestion', () => {
    expect(
      getVisibleTalkSuggestions(
        { ...READY, title: '  No Condemnation  ' },
        { ...EMPTY_FORM, title: '   ' }
      ).title
    ).toBe('No Condemnation');
  });

  it('lists every suggestion for an empty form', () => {
    expect(getVisibleTalkSuggestions(READY, EMPTY_FORM)).toEqual({
      format: 'lecture',
      scripture: 'Romans 8',
      speakerName: 'John Owen',
      title: 'No Condemnation',
      topicIds: [GRACE, PRAYER],
    });
  });

  it('leaves out topics already selected', () => {
    expect(
      getVisibleTalkSuggestions(READY, { ...EMPTY_FORM, topicIds: [GRACE] })
        .topicIds
    ).toEqual([PRAYER]);
  });

  it.each(['pending', 'failed'] as const)(
    'shows nothing while %s',
    (status) => {
      expect(
        getVisibleTalkSuggestions({ ...READY, status }, EMPTY_FORM)
      ).toEqual({
        format: null,
        scripture: null,
        speakerName: null,
        title: null,
        topicIds: [],
      });
    }
  );
});
