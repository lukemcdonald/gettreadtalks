import type { Doc, Id } from '../../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { components } from '../../../_generated/api';
import { getSiteUrl } from '../../../lib/siteUrl';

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
  const talks = speaker
    ? await ctx.db
        .query('talks')
        .withIndex('by_slug', (q) => q.eq('slug', args.talkSlug))
        .take(20)
    : [];
  const candidates = await Promise.all(
    talks
      .filter((talk) => talk.speakerId === speaker?._id)
      .map(async (talk) => ({
        existing: await ctx.db
          .query(table)
          .withIndex('by_userId_and_talkId', (q) =>
            q.eq('userId', userId).eq('talkId', talk._id)
          )
          .first(),
        talk,
      }))
  );
  const published = candidates.find(
    (candidate) => candidate.talk.status === 'published'
  );
  const match = present
    ? published
    : (candidates.find((candidate) => candidate.existing) ?? published);

  if (!(speaker && match)) {
    throw new ConvexError(
      `No published talk "${args.talkSlug}" by speaker "${args.speakerSlug}". Use search_talks to find talk and speaker slugs.`
    );
  }

  if (present && !match.existing) {
    await ctx.db.insert(table, { talkId: match.talk._id, userId });
  }

  if (!present && match.existing) {
    await ctx.db.delete(match.existing._id);
  }

  return buildMcpTalk({ speaker, talk: match.talk });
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

/**
 * Revoke every connected agent and API key for a user. The component lists
 * one page at a time, so keep going until none are left.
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
