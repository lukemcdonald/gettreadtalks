import type { Doc, Id } from '../../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { components } from '../../../_generated/api';
import { getSiteUrl } from '../../../lib/siteUrl';
import { loadTalkBySpeakerAndSlug, slugify } from '../../../lib/utils';
import { hasTalkTranscriptSource } from '../../../lib/videoUrl';
import { isAdmin } from '../../auth/helpers';
import { searchSpeakers } from '../../speakers/helpers';
import { buildTalkEditUrl } from '../../talks/helpers';

// Speaker search lists first-name matches first, so read past them to reach last names.
const MAX_SPEAKER_SUGGESTIONS = 25;

export function formatSpeakerName(
  speaker: Pick<Doc<'speakers'>, 'firstName' | 'lastName'>
) {
  return `${speaker.firstName} ${speaker.lastName}`;
}

/**
 * A talk as the user MCP tools return it: slugs to chain the next call and a
 * canonical URL.
 */
export function buildMcpTalk(args: {
  speaker: Pick<Doc<'speakers'>, 'firstName' | 'lastName' | 'slug'> | null;
  talk: Pick<Doc<'talks'>, 'slug' | 'title'>;
}) {
  const { speaker, talk } = args;
  const path = speaker
    ? `/talks/${speaker.slug}/${talk.slug}`
    : `/talks/${talk.slug}`;

  return {
    speakerName: speaker ? formatSpeakerName(speaker) : null,
    speakerSlug: speaker?.slug ?? null,
    talkSlug: talk.slug,
    title: talk.title,
    url: `${getSiteUrl()}${path}`,
  };
}

async function loadSpeaker(ctx: QueryCtx, args: { name?: string }) {
  const name = args.name?.trim();

  if (!name) {
    return { problem: null, speaker: null };
  }

  const speaker = await getOneFrom(
    ctx.db,
    'speakers',
    'by_slug',
    slugify(name)
  );

  if (speaker) {
    return { problem: null, speaker };
  }

  const matches = await searchSpeakers(ctx, {
    limit: MAX_SPEAKER_SUGGESTIONS,
    queryText: name,
  });
  const suggestions = matches
    .map((match) => `${formatSpeakerName(match)} (${match.slug})`)
    .join(', ');
  const closest = suggestions
    ? ` Close matches: ${suggestions}. Use one only if it is the same person.`
    : '';

  return {
    problem: `No speaker matches "${name}".${closest} Otherwise leave speaker out, and the admin can add the speaker on the edit page.`,
    speaker: null,
  };
}

async function loadTopics(ctx: QueryCtx, args: { names: string[] }) {
  const names = args.names.map((name) => name.trim()).filter(Boolean);

  if (names.length === 0) {
    return { problem: null, topics: [] };
  }

  const allTopics = await ctx.db.query('topics').collect();
  const topics = new Set<Doc<'topics'>>();
  const unknownNames: string[] = [];

  for (const name of names) {
    const slug = slugify(name);
    const topic =
      allTopics.find((row) => row.slug === slug) ??
      allTopics.find((row) => slugify(row.title) === slug);

    if (topic) {
      topics.add(topic);
    } else {
      unknownNames.push(`"${name}"`);
    }
  }

  const slugs = allTopics
    .map((topic) => topic.slug)
    .toSorted()
    .join(', ');

  return {
    problem:
      unknownNames.length > 0
        ? `No topic matches ${unknownNames.join(', ')}. Choose from: ${slugs}. Or leave topics out.`
        : null,
    topics: [...topics],
  };
}

export async function loadSpeakerAndTopics(
  ctx: QueryCtx,
  args: { refusal: string; speaker?: string; topics?: string[] }
) {
  const [speakerResult, topicsResult] = await Promise.all([
    loadSpeaker(ctx, { name: args.speaker }),
    loadTopics(ctx, { names: args.topics ?? [] }),
  ]);
  const problems = [speakerResult.problem, topicsResult.problem].filter(
    (problem) => problem !== null
  );

  if (problems.length > 0) {
    throw new ConvexError(`${args.refusal} ${problems.join(' ')}`);
  }

  return { speaker: speakerResult.speaker, topics: topicsResult.topics };
}

/** Refuses a title the speaker already has, since both talks would share one address. */
export async function assertTitleIsFree(
  ctx: QueryCtx,
  args: {
    refusal: string;
    slug: string;
    speakerId?: Id<'speakers'>;
    talkId?: Id<'talks'>;
  }
) {
  const { refusal, slug, speakerId, talkId } = args;
  const sameTitleTalk =
    speakerId && slug
      ? await loadTalkBySpeakerAndSlug(ctx, {
          excludeId: talkId,
          slug,
          speakerId,
        })
      : null;

  if (sameTitleTalk) {
    throw new ConvexError(
      `${refusal} This speaker already has a talk with this title. Give the user its edit page: ${buildTalkEditUrl(sameTitleTalk._id)}`
    );
  }
}

/**
 * Add or remove a talk in a user's favorites or finished list by slugs.
 * Adding needs a published talk. Removing also accepts a talk that was
 * unpublished after the user saved it, so every listed talk can be removed.
 * Repeating a call is harmless.
 */
export async function setUserTalkRowBySlugs(
  ctx: MutationCtx,
  args: {
    present: boolean;
    speakerSlug: string;
    table: 'userFavoriteTalks' | 'userFinishedTalks';
    talkSlug: string;
    userId: Id<'users'>;
  }
) {
  const { present, table, userId } = args;
  const speaker = await getOneFrom(
    ctx.db,
    'speakers',
    'by_slug',
    args.speakerSlug
  );
  const talk = speaker
    ? await loadTalkBySpeakerAndSlug(ctx, {
        slug: args.talkSlug,
        speakerId: speaker._id,
      })
    : null;
  const existing = talk
    ? await ctx.db
        .query(table)
        .withIndex('by_userId_and_talkId', (q) =>
          q.eq('userId', userId).eq('talkId', talk._id)
        )
        .first()
    : null;
  const canChange =
    talk?.status === 'published' || (!present && existing !== null);

  if (!(speaker && talk && canChange)) {
    throw new ConvexError(
      `No published talk "${args.talkSlug}" by speaker "${args.speakerSlug}". Use search_talks to find talk and speaker slugs.`
    );
  }

  if (present && !existing) {
    await ctx.db.insert(table, { talkId: talk._id, userId });
  }

  if (!present && existing) {
    await ctx.db.delete(existing._id);
  }

  return buildMcpTalk({ speaker, talk });
}

/**
 * Fail closed when an MCP credential outlives its user, so a token the
 * account deletion missed still cannot read or write.
 */
export async function requireUserForMcp(
  ctx: QueryCtx,
  args: { userId: Id<'users'> }
) {
  const user = await ctx.db.get('users', args.userId);

  if (!user) {
    throw new ConvexError('This TREAD Talks account no longer exists.');
  }

  return user;
}

export async function requireAdminForMcp(
  ctx: QueryCtx,
  args: { userId: Id<'users'> }
) {
  const user = await requireUserForMcp(ctx, args);

  if (!isAdmin(user)) {
    throw new ConvexError(
      'Only TREAD Talks admins can create, read, or edit draft talks. Do not retry.'
    );
  }

  return user;
}

/**
 * The talk that already has a link's video. An ID that is itself a web address
 * names a page, which can hold several videos, so it only counts as a possible repeat.
 */
export async function loadRepeatTalk(
  ctx: QueryCtx,
  args: { mediaId?: string; mediaUrl: string }
) {
  const { mediaId, mediaUrl } = args;
  const sameLinkTalk = await ctx.db
    .query('talks')
    .withIndex('by_mediaUrl', (q) => q.eq('mediaUrl', mediaUrl))
    .first();

  if (sameLinkTalk || !mediaId || hasTalkTranscriptSource(mediaId)) {
    return sameLinkTalk;
  }

  return await ctx.db
    .query('talks')
    .withIndex('by_mediaId', (q) => q.eq('mediaId', mediaId))
    .first();
}

/** Another talk that shares a saved talk's media ID, so it may be the same video. */
export async function loadPossibleRepeatTalk(
  ctx: QueryCtx,
  args: { talk: Doc<'talks'> }
) {
  const { _id: talkId, mediaId } = args.talk;

  if (!mediaId) {
    return null;
  }

  const talks = await ctx.db
    .query('talks')
    .withIndex('by_mediaId', (q) => q.eq('mediaId', mediaId))
    .take(2);

  return talks.find((talk) => talk._id !== talkId) ?? null;
}

/** What a draft request must pass before anything is looked up or created. */
export async function requireTalkDraftRequest(
  ctx: QueryCtx,
  args: { mediaUrl: string; userId: Id<'users'> }
) {
  await requireAdminForMcp(ctx, { userId: args.userId });

  if (!hasTalkTranscriptSource(args.mediaUrl)) {
    throw new ConvexError(
      'mediaUrl must be a full web address that starts with http:// or https://.'
    );
  }
}

/**
 * Revoke every connected agent and API key for a user (the component stores
 * both as grants). It lists one page at a time, so keep going until none are
 * left.
 */
export async function revokeMcpConnections(
  ctx: MutationCtx,
  args: { userId: Id<'users'> }
) {
  let connections = await ctx.runQuery(components.mcp.grants.list, args);

  while (connections.length > 0) {
    for (const connection of connections) {
      // oxlint-disable-next-line no-await-in-loop -- nested component mutations run one at a time
      await ctx.runMutation(components.mcp.grants.revoke, {
        grantId: connection._id,
        userId: args.userId,
      });
    }

    // oxlint-disable-next-line no-await-in-loop -- read the next page after revoking this one
    connections = await ctx.runQuery(components.mcp.grants.list, args);
  }
}
