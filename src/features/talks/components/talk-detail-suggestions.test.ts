import type { Id } from '@/convex/_generated/dataModel';
import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';

import { describe, expect, it } from 'vitest';

import { getVisibleTalkSuggestions } from './talk-detail-suggestions';

const GRACE = 'topic_grace' as Id<'topics'>;
const PRAYER = 'topic_prayer' as Id<'topics'>;

const READY: TalkDetailSuggestions = {
  format: 'lecture',
  scripture: 'Romans 8',
  status: 'ready',
  title: 'No Condemnation',
  topicIds: [GRACE, PRAYER],
};

const EMPTY_FORM = {
  format: '' as const,
  scripture: '',
  title: '',
  topicIds: [],
};

describe('getVisibleTalkSuggestions', () => {
  it('hides a scripture suggestion equal to the field', () => {
    expect(
      getVisibleTalkSuggestions(READY, {
        ...EMPTY_FORM,
        scripture: ' Romans 8 ',
      }).scripture
    ).toBeNull();
  });

  it('shows a scripture suggestion that differs from a filled field', () => {
    expect(
      getVisibleTalkSuggestions(READY, {
        ...EMPTY_FORM,
        scripture: 'John 3',
      }).scripture
    ).toBe('Romans 8');
  });

  it('hides a title the field already has and shows a different one', () => {
    expect(
      getVisibleTalkSuggestions(READY, {
        ...EMPTY_FORM,
        title: 'No Condemnation ',
      }).title
    ).toBeNull();
    expect(
      getVisibleTalkSuggestions(READY, { ...EMPTY_FORM, title: 'Untitled' })
        .title
    ).toBe('No Condemnation');
  });

  it('hides a format the form already has', () => {
    expect(
      getVisibleTalkSuggestions(READY, { ...EMPTY_FORM, format: 'lecture' })
        .format
    ).toBeNull();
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
      ).toEqual({ format: null, scripture: null, title: null, topicIds: [] });
    }
  );
});
