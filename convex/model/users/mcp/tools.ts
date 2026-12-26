import { v } from 'convex/values';

import {
  mcpContentGaps,
  mcpContentGapsArgs,
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkDraft,
  mcpTalkDraftArgs,
  mcpTalkDraftProgress,
  mcpTalkDraftUpdateArgs,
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
      'The transcript, summary, study questions, and suggested details are drafted in the background over a few minutes. If this call returns the draft, give the user editUrl right away, tell them they can ask you to check, and use get_draft_talk with talkId when they do. If it starts a background task instead, the draft arrives on its own when the drafting ends or needs the admin, so do not check in the meantime, and give the user editUrl then.',
      'When the drafting ends, tell the user what finished or needs them, show the suggestions, ask which to keep, and save those with update_draft_talk. If it needs the user, offer to check again after they act, since no second result arrives.',
    ].join(' '),
    returns: mcpTalkDraftProgress,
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
  get_draft_talk: {
    annotations: { readOnlyHint: true },
    args: { talk: v.string() },
    description: [
      'Check on a draft talk: how its background work is going, its saved details, and the suggested details. Admins only.',
      'Takes the talkId or editUrl from create_talk. If you have neither, find the draft with list_content_gaps.',
      'progress.state is working (nothing to do yet), finished, failed (a step failed; the other results are still usable), needs_admin (the admin must act on the edit page), or stopped (nothing is running and some steps never ran; the admin can start them on the edit page). Each step gives a message when there is a reason to pass on.',
      'talk holds what is saved. suggestions holds ideas that are not saved, or null when there are none; speakerSlug is null when that speaker is not on TREAD Talks.',
      'Show the suggestions to the user and ask which to keep, then save those with update_draft_talk. Checking starts no work and costs nothing, but check when the user asks instead of repeatedly.',
    ].join(' '),
    returns: mcpTalkDraftProgress,
    scope: 'content:write',
  },
  list_content_gaps: {
    annotations: { readOnlyHint: true },
    args: mcpContentGapsArgs,
    description: [
      'List draft and published talks that still need work, what each one is missing, and why. Admins only. Use it for questions such as which talks have no summary, or to find a draft when you have no link.',
      'Leave every filter out to list all drafts and any published talk that is missing something. status keeps only drafts or only published talks. missing keeps talks that lack any of the items you name. Drafts come first, newest created first, then published talks, newest published first.',
      'To check one talk, draft or published, give talk: its talkId, edit link, or gettreadtalks.com link. The other filters are then ignored, and an empty missing list means nothing is missing.',
      'If notice is set, the list is incomplete, even when talks is empty: pass that on, never give a total, and call again with cursor set to continueCursor and the same filters. Talks can change between calls, so match them by talkId.',
      'transcript, summary, and study each have a state: saved; missing (never made); working (being made now); stalled (started, but nothing is happening); needs_review (an older study the admin must save on the edit page); failed; needs_admin (the admin must confirm a cost); or not_possible (this link cannot be transcribed). message gives the reason when there is one. Topics count as missing when the only one is Uncategorized. Scripture counts only for sermons and talks with no format.',
      'Checking starts no work and costs nothing. To carry on with a draft, use get_draft_talk with its talkId; it calls a needs_review step done, a not_possible step failed, and a stalled step not_run. For a stalled step the admin must use Cancel generation on the edit page before starting it again. For a published talk, give the user editUrl.',
    ].join(' '),
    returns: mcpContentGaps,
    scope: 'content:write',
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
  update_draft_talk: {
    annotations: {
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    args: mcpTalkDraftUpdateArgs,
    description: [
      'Save details to a draft talk. Admins only. Send only what the user approved or typed in this chat, never a suggestion they have not seen. It never publishes and never changes a published talk.',
      'talk is the talkId or editUrl from create_talk. Details left out stay as they are: title; speaker (full name or slug, and it must already be on TREAD Talks); scripture; format; topics (the complete list, up to 3 names or slugs that already exist).',
      'A detail that already has a different value is refused, and nothing is saved. Only when the user asks to change that detail, list it in replace.',
      'An unknown speaker or topic saves nothing and returns the choices.',
      'After it succeeds, give the user editUrl to review and publish.',
    ].join(' '),
    returns: mcpTalkDraft,
    scope: 'content:write',
  },
} as const;
