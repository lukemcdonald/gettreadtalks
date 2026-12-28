import type { Infer } from 'convex/values';

import { literals } from 'convex-helpers/validators';
import { v } from 'convex/values';

export const talkFormats = [
  'debate',
  'lecture',
  'panel-discussion',
  'qa',
  'sermon',
  'street-evangelism',
  'testimony',
] as const;

export type TalkFormat = (typeof talkFormats)[number];

export const talkFormat = literals(...talkFormats);

export function parseTalkFormat(value?: string | null) {
  if (!value) {
    return;
  }

  return talkFormats.find((format) => format === value);
}

export const talkDetailSuggestionsStatus = v.union(
  v.literal('failed'),
  v.literal('pending'),
  v.literal('ready')
);

export const talkDetailSuggestions = v.object({
  format: v.optional(talkFormat),
  generatedAt: v.optional(v.number()),
  /** Plain failure text shown to the admin. */
  message: v.optional(v.string()),
  scripture: v.optional(v.string()),
  /** Matched to a speaker by name in the editor; the talk's speaker is never set from it. */
  speakerName: v.optional(v.string()),
  status: talkDetailSuggestionsStatus,
  title: v.optional(v.string()),
  topicIds: v.optional(v.array(v.id('topics'))),
});

export type TalkDetailSuggestions = Infer<typeof talkDetailSuggestions>;

/** Admin-only talk fields. `toPublicTalk` drops every field listed here. */
export const privateTalkFields = {
  detailSuggestions: v.optional(talkDetailSuggestions),
  draftStudy: v.optional(v.string()),
  draftSummary: v.optional(v.string()),
  /** The generation run allowed to write drafts; canceling clears it so a stale run's saves are dropped. */
  generationRunId: v.optional(v.string()),
  /** What the AI asks a person to check in the summary it wrote. Saving an edited summary clears it. */
  summaryFlags: v.optional(v.array(v.string())),
};

export const talkTranscriptQuality = v.union(
  v.literal('fair'),
  v.literal('good'),
  v.literal('poor')
);

export const talkTranscriptSource = v.union(
  v.literal('hosted_stt'),
  v.literal('manual'),
  v.literal('speaker_audio_stt'),
  v.literal('speaker_published'),
  v.literal('video_audio_stt'),
  v.literal('youtube_captions')
);

export const talkTranscriptStatus = v.union(
  v.literal('blocked'),
  v.literal('done'),
  v.literal('failed')
);

export const talkTranscriptFetchErrorCode = v.union(
  v.literal('JOB_NOT_FOUND'),
  v.literal('NEEDS_CONFIRMATION'),
  v.literal('NO_TRANSCRIPT'),
  v.literal('NOT_FOUND'),
  v.literal('OVER_BUDGET'),
  v.literal('PROVIDER_AUTH_FAILED'),
  v.literal('PROVIDER_ERROR'),
  v.literal('QUOTA_EXCEEDED'),
  v.literal('QUOTA_EXHAUSTED'),
  v.literal('RATE_LIMITED'),
  v.literal('RESTRICTED'),
  v.literal('TIMED_OUT'),
  v.literal('UNSUPPORTED_URL')
);

export type TranscriptFetchErrorCode = Infer<
  typeof talkTranscriptFetchErrorCode
>;

export const talkTranscriptFetchCost = v.object({
  creditsLeft: v.optional(v.number()),
  creditsResetAt: v.number(),
  durationSeconds: v.optional(v.number()),
  estimatedCredits: v.optional(v.number()),
});

export type TranscriptFetchCost = Infer<typeof talkTranscriptFetchCost>;

export const TALK_DRAFT_PENDING = 'pending';

export const talkTranscriptFetchStatus = v.union(
  v.literal('canceled'),
  v.literal('failed'),
  v.literal('pending'),
  v.literal('success')
);

export const talkTranscriptFetchLastError = v.object({
  cost: v.optional(talkTranscriptFetchCost),
  errorCode: talkTranscriptFetchErrorCode,
  message: v.string(),
  retryAfter: v.optional(v.number()),
});
