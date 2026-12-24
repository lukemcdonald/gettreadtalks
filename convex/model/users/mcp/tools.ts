import { v } from 'convex/values';

import {
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkDraft,
  mcpTalkDraftArgs,
  mcpTalkFavorited,
  mcpTalkFinished,
} from './validators';

const talkArgs = {
  speakerSlug: v.string(),
  talkSlug: v.string(),
};

const talkArgsDescription =
  'Takes the speaker and talk slugs from search_talks, get_talk, or a list tool.';

/**
 * Everything about the account tools except their handlers. `convex/mcp.ts`
 * runs them, and the public `/mcp` route lists them before sign-in.
 */
export const mcpAccountTools = {
  create_talk: {
    annotations: {
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    args: mcpTalkDraftArgs,
    description: [
      'Create a draft talk on TREAD Talks from a link. Admins only. Use it only when the user asks to create or add a talk. It never publishes.',
      'Only mediaUrl is required: the full video or audio link, exactly as the user gave it.',
      'Leave out any detail you do not know instead of guessing: title; speaker (full name or slug, and it must already be on TREAD Talks); scripture (the main passage, such as Matthew 1:18-25); format; topics (up to 3 names or slugs that already exist).',
      'An unknown speaker or topic creates nothing and returns the choices.',
      'If possibleRepeatEditUrl is set, the draft was created, but an earlier talk may be the same video: warn the user and give them both edit links to compare.',
      'After it succeeds, give the user editUrl to review and publish the draft. The transcript, summary, and study questions are drafted in the background.',
    ].join(' '),
    returns: mcpTalkDraft,
    scope: 'content:write',
  },
  favorite_talk: {
    annotations: { destructiveHint: false, idempotentHint: true },
    args: talkArgs,
    description: `Add a published talk to the user's favorites. ${talkArgsDescription}`,
    returns: mcpTalkFavorited,
    scope: 'favorites:write',
  },
  finish_talk: {
    annotations: { destructiveHint: false, idempotentHint: true },
    args: talkArgs,
    description: `Mark a published talk as finished for the user. ${talkArgsDescription}`,
    returns: mcpTalkFinished,
    scope: 'finished:write',
  },
  list_my_favorites: {
    annotations: { readOnlyHint: true },
    args: {},
    description:
      "List the user's favorite talks, speakers, and clips (up to 100 of each) with slugs and gettreadtalks.com URLs.",
    returns: mcpFavorites,
    scope: 'favorites:read',
  },
  list_my_finished_talks: {
    annotations: { readOnlyHint: true },
    args: {},
    description:
      'List the talks the user has finished, newest first (up to 100), with slugs and gettreadtalks.com URLs.',
    returns: mcpFinishedTalks,
    scope: 'finished:read',
  },
  unfavorite_talk: {
    annotations: { destructiveHint: true, idempotentHint: true },
    args: talkArgs,
    description: `Remove a talk from the user's favorites. ${talkArgsDescription}`,
    returns: mcpTalkFavorited,
    scope: 'favorites:write',
  },
  unfinish_talk: {
    annotations: { destructiveHint: true, idempotentHint: true },
    args: talkArgs,
    description: `Mark a talk as not finished for the user. ${talkArgsDescription}`,
    returns: mcpTalkFinished,
    scope: 'finished:write',
  },
} as const;
