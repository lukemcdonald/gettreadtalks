import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

import { insertTalkTranscript as insertTalkTranscriptRow } from './helpers';

type TalkFields = WithoutSystemFields<Doc<'talks'>>;
type TalkTranscriptFields = WithoutSystemFields<Doc<'talkTranscripts'>>;

export async function insertTalk(
  ctx: MutationCtx,
  overrides: Partial<TalkFields> & Pick<TalkFields, 'speakerId'>
) {
  return await ctx.db.insert('talks', {
    mediaUrl: 'https://www.youtube.com/watch?v=0SVTl4Xa5fY',
    slug: 'grace-abounding',
    status: 'published',
    title: 'Grace Abounding',
    ...overrides,
  });
}

export async function insertTalkTranscript(
  ctx: MutationCtx,
  overrides: Partial<TalkTranscriptFields> &
    Pick<TalkTranscriptFields, 'talkId'>
) {
  return await insertTalkTranscriptRow(ctx, {
    fields: {
      source: 'manual',
      status: 'done',
      text: 'A transcript',
      ...overrides,
    },
  });
}
