import type { Doc, Id } from '../../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { components } from '../../../_generated/api';
import { getSiteUrl } from '../../../lib/siteUrl';
import { slugify } from '../../../lib/utils';
import { listMediaUrlForms } from '../../../lib/videoUrl';
import { isAdmin } from '../../auth/helpers';
import { searchSpeakers } from '../../speakers/helpers';

// Speaker search lists first-name matches first, so read past them to reach last names.
const MAX_SPEAKER_SUGGESTIONS = 25;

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
    speakerName: speaker ? `${speaker.firstName} ${speaker.lastName}` : null,
    speakerSlug: speaker?.slug ?? null,
    talkSlug: talk.slug,
    title: talk.title,
    url: `${getSiteUrl()}${path}`,
  };
}

export function buildTalkEditUrl(talkId: Id<'talks'>) {
  return `${getSiteUrl()}/manage/talks/${talkId}`;
}

/** Talk slugs are unique per speaker, so look within the speaker's talks. */
export async function getTalkBySpeakerAndSlug(
  ctx: QueryCtx,
  args: { slug: string; speakerId: Id<'speakers'> }
) {
  const speakerTalks = await ctx.db
    .query('talks')
    .withIndex('by_speakerId_and_status', (q) =>
      q.eq('speakerId', args.speakerId)
    )
    .collect();

  return speakerTalks.find((talk) => talk.slug === args.slug) ?? null;
}

export async function getTalkByMediaUrl(
  ctx: QueryCtx,
  args: { mediaUrl: string }
) {
  const matches = await Promise.all(
    listMediaUrlForms(args.mediaUrl).map(
      async (mediaUrl) =>
        await ctx.db
          .query('talks')
          .withIndex('by_mediaUrl', (q) => q.eq('mediaUrl', mediaUrl))
          .first()
    )
  );

  return matches.find((talk) => talk !== null) ?? null;
}

async function resolveSpeaker(ctx: QueryCtx, args: { name?: string }) {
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
    .map((match) => `${match.firstName} ${match.lastName} (${match.slug})`)
    .join(', ');
  const closest = suggestions ? ` Close matches: ${suggestions}.` : '';

  return {
    problem: `No speaker matches "${name}".${closest} Use one of these only if it is the same person. Otherwise leave speaker out, and the admin can add the speaker on the edit page.`,
    speaker: null,
  };
}

async function resolveTopics(ctx: QueryCtx, args: { names: string[] }) {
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

/** Reports every unknown name at once, so the model can fix the call in one retry. */
export async function resolveSpeakerAndTopics(
  ctx: QueryCtx,
  args: { speaker?: string; topics?: string[] }
) {
  const [speakerResult, topicsResult] = await Promise.all([
    resolveSpeaker(ctx, { name: args.speaker }),
    resolveTopics(ctx, { names: args.topics ?? [] }),
  ]);
  const problems = [speakerResult.problem, topicsResult.problem].filter(
    (problem) => problem !== null
  );

  if (problems.length > 0) {
    throw new ConvexError(`No talk was created. ${problems.join(' ')}`);
  }

  return { speaker: speakerResult.speaker, topics: topicsResult.topics };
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
    ? await getTalkBySpeakerAndSlug(ctx, {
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

/** Reads the role on every call, because a connection keeps its scopes after a role change. */
export async function requireAdminForMcp(
  ctx: QueryCtx,
  args: { userId: Id<'users'> }
) {
  const user = await requireUserForMcp(ctx, args);

  if (!isAdmin(user)) {
    throw new ConvexError(
      'Only TREAD Talks admins can create talks. Do not retry.'
    );
  }

  return user;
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
