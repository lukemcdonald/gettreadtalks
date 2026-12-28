import { literals } from 'convex-helpers/validators';
import { v } from 'convex/values';

import { statusType } from '../../../lib/validators/shared';
import { talkFormat } from '../../talks/validators';

export const mcpTalk = v.object({
  speakerName: v.nullable(v.string()),
  speakerSlug: v.nullable(v.string()),
  talkSlug: v.string(),
  title: v.string(),
  url: v.string(),
});

export const mcpFavorites = v.object({
  clips: v.array(
    v.object({ slug: v.string(), title: v.string(), url: v.string() })
  ),
  speakers: v.array(
    v.object({ name: v.string(), slug: v.string(), url: v.string() })
  ),
  talks: v.array(mcpTalk),
});

export const mcpFinishedTalks = v.object({ talks: v.array(mcpTalk) });

export const mcpTalkDraftArgs = {
  format: v.optional(talkFormat),
  mediaUrl: v.string(),
  scripture: v.optional(v.string()),
  speaker: v.optional(v.string()),
  title: v.optional(v.string()),
  topics: v.optional(v.array(v.string())),
};

const mcpTalkDraftDetails = v.object({
  createdAt: v.string(),
  editUrl: v.string(),
  format: v.nullable(talkFormat),
  mediaUrl: v.string(),
  scripture: v.nullable(v.string()),
  speakerName: v.nullable(v.string()),
  status: v.literal('draft'),
  talkId: v.id('talks'),
  title: v.nullable(v.string()),
  topics: v.array(v.string()),
});

export const mcpTalkDraft = v.object({ talk: mcpTalkDraftDetails });

const mcpTalkDraftStep = v.object({
  message: v.nullable(v.string()),
  state: literals('done', 'failed', 'needs_admin', 'not_run', 'working'),
});

export const mcpTalkDraftProgress = v.object({
  possibleRepeatEditUrl: v.nullable(v.string()),
  progress: v.object({
    state: literals('failed', 'finished', 'needs_admin', 'stopped', 'working'),
    steps: v.object({
      details: mcpTalkDraftStep,
      study: mcpTalkDraftStep,
      summary: mcpTalkDraftStep,
      transcript: mcpTalkDraftStep,
    }),
  }),
  suggestions: v.nullable(
    v.object({
      format: v.nullable(talkFormat),
      scripture: v.nullable(v.string()),
      speakerName: v.nullable(v.string()),
      speakerSlug: v.nullable(v.string()),
      title: v.nullable(v.string()),
      topics: v.array(v.string()),
    })
  ),
  talk: mcpTalkDraftDetails,
});

const { mediaUrl: _mediaUrl, ...mcpTalkDetailArgs } = mcpTalkDraftArgs;

export const mcpTalkDraftUpdateArgs = {
  ...mcpTalkDetailArgs,
  replace: v.optional(
    v.array(literals('format', 'scripture', 'speaker', 'title', 'topics'))
  ),
  talk: v.string(),
};

const mcpTalkGap = literals(
  'transcript',
  'summary',
  'study',
  'topics',
  'scripture'
);

export const mcpContentGapsArgs = {
  cursor: v.optional(v.string()),
  missing: v.optional(v.array(mcpTalkGap)),
  status: v.optional(statusType),
  talk: v.optional(v.string()),
};

const mcpTalkGapStep = v.object({
  message: v.nullable(v.string()),
  state: literals(
    'failed',
    'missing',
    'needs_admin',
    'needs_review',
    'not_possible',
    'saved',
    'stalled',
    'working'
  ),
});

export const mcpTalkGaps = v.object({
  editUrl: v.string(),
  format: v.nullable(talkFormat),
  missing: v.array(mcpTalkGap),
  speakerName: v.nullable(v.string()),
  status: statusType,
  study: mcpTalkGapStep,
  summary: mcpTalkGapStep,
  talkId: v.id('talks'),
  title: v.nullable(v.string()),
  transcript: mcpTalkGapStep,
  url: v.nullable(v.string()),
});

export const mcpContentGaps = v.object({
  continueCursor: v.nullable(v.string()),
  notice: v.nullable(v.string()),
  talks: v.array(mcpTalkGaps),
});

export const mcpTalkFavorited = v.object({
  favorited: v.boolean(),
  talk: mcpTalk,
});

export const mcpTalkFinished = v.object({
  finished: v.boolean(),
  talk: mcpTalk,
});
