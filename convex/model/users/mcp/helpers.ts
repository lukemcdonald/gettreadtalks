import type { Doc, Id } from '../../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { components } from '../../../_generated/api';
import { getSiteUrl } from '../../../lib/siteUrl';
import { isAdmin } from '../../auth/helpers';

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
  // Talk slugs are unique per speaker, so look within the speaker's talks.
  const speakerTalks = speaker
    ? await ctx.db
        .query('talks')
        .withIndex('by_speakerId_and_status', (q) =>
          q.eq('speakerId', speaker._id)
        )
        .collect()
    : [];
  const talk = speakerTalks.find((row) => row.slug === args.talkSlug);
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

/**
 * Require the admin role for an MCP call. Scopes only narrow a connection and
 * anyone can grant them, so the role is read from the user on every call.
 */
export async function requireAdminForMcp(
  ctx: QueryCtx,
  args: { userId: Id<'users'> }
) {
  const user = await requireUserForMcp(ctx, args);

  if (!isAdmin(user)) {
    throw new ConvexError('Only TREAD Talks admins can use this tool.');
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
