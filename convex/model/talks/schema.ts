import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { statusType, timestampFields } from '../../lib/validators';
import {
  talkDetailSuggestions,
  talkFormat,
  talkTranscriptFetchCost,
  talkTranscriptFetchErrorCode,
  talkTranscriptFetchStatus,
  talkTranscriptQuality,
  talkTranscriptSource,
  talkTranscriptStatus,
} from './validators';

export const talkFields = {
  ...timestampFields,
  collectionId: v.optional(v.id('collections')),
  collectionOrder: v.optional(v.number()),
  detailSuggestions: v.optional(talkDetailSuggestions),
  draftStudy: v.optional(v.string()),
  draftSummary: v.optional(v.string()),
  featured: v.optional(v.boolean()),
  format: v.optional(talkFormat),
  /** The generation run allowed to write drafts; canceling clears it so a stale run's saves are dropped. */
  generationRunId: v.optional(v.string()),
  /** Set when a talkTranscripts row exists, so listings skip reading transcript text. */
  hasTranscript: v.optional(v.boolean()),
  /** The transcripts service's ID for the link, shared by every link form of one video. */
  mediaId: v.optional(v.string()),
  mediaUrl: v.string(),
  publishedAt: v.optional(v.number()),
  scripture: v.optional(v.string()),
  slug: v.string(),
  speakerId: v.optional(v.id('speakers')),
  status: statusType,
  summary: v.optional(v.string()),
  summaryGeneratedAt: v.optional(v.number()),
  summaryGenerator: v.optional(v.string()),
  summaryManuallyEditedAt: v.optional(v.number()),
  title: v.string(),
};

export const talkTranscriptFields = {
  failureReason: v.optional(v.string()),
  fetchedAt: v.optional(v.number()),
  mediaUrlHash: v.optional(v.string()),
  model: v.optional(v.string()),
  quality: v.optional(talkTranscriptQuality),
  source: talkTranscriptSource,
  sourceDescription: v.optional(v.string()),
  sourceTitle: v.optional(v.string()),
  sourceUrl: v.optional(v.string()),
  status: talkTranscriptStatus,
  talkId: v.id('talks'),
  text: v.optional(v.string()),
  wordCount: v.optional(v.number()),
};

export const talkTranscriptFetchFields = {
  checkedAt: v.number(),
  continueDraft: v.optional(v.boolean()),
  cost: v.optional(talkTranscriptFetchCost),
  errorCode: v.optional(talkTranscriptFetchErrorCode),
  /** The generation run that drafts from this transcript. Unset when nothing follows the fetch. */
  generationRunId: v.optional(v.string()),
  /** Set while the transcripts service is still generating; the run resumes this job. */
  jobId: v.optional(v.string()),
  message: v.optional(v.string()),
  retryAfter: v.optional(v.number()),
  status: talkTranscriptFetchStatus,
  talkId: v.id('talks'),
};

export const talkTables = {
  talkTranscriptFetches: defineTable(talkTranscriptFetchFields).index(
    'by_talkId',
    ['talkId']
  ),
  talkTranscripts: defineTable(talkTranscriptFields).index('by_talkId', [
    'talkId',
  ]),
  talks: defineTable(talkFields)
    .index('by_collectionId_and_collectionOrder', [
      'collectionId',
      'collectionOrder',
    ])
    .index('by_collectionId_and_status', ['collectionId', 'status'])
    .index('by_featured_and_status', ['featured', 'status'])
    .index('by_format_status_and_publishedAt', [
      'format',
      'status',
      'publishedAt',
    ])
    .index('by_mediaId', ['mediaId'])
    .index('by_mediaUrl', ['mediaUrl'])
    .index('by_slug', ['slug'])
    .index('by_speakerId_and_status', ['speakerId', 'status'])
    // Not a redundant prefix: orders drafts by creation, which by_status_and_publishedAt cannot.
    .index('by_status', ['status'])
    .index('by_status_and_publishedAt', ['status', 'publishedAt'])
    .searchIndex('search_title', {
      filterFields: ['status'],
      searchField: 'title',
    }),
};
