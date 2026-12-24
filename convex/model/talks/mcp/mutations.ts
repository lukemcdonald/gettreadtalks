import type { Doc, Id } from '../../../_generated/dataModel';
import type { QueryCtx } from '../../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError, v } from 'convex/values';

import { internalMutation } from '../../../_generated/server';
import { getSiteUrl } from '../../../lib/siteUrl';
import { getOrThrow, slugify } from '../../../lib/utils';
import { getVideoId, hasTalkTranscriptSource } from '../../../lib/videoUrl';
import { requireAdminForMcp } from '../../users/mcp/helpers';
import { createTalkWithRelations } from '../mutations';
import { talkFormat } from '../validators';
import { mcpTalkDraft } from './validators';

async function loadSpeakerBySlug(
  ctx: QueryCtx,
  { slug }: { slug: string | undefined }
) {
  if (slug === undefined) {
    return null;
  }

  const speaker = await getOneFrom(ctx.db, 'speakers', 'by_slug', slug);

  if (!speaker) {
    throw new ConvexError(
      `No speaker "${slug}". Use find_speakers to find the slug, or leave speakerSlug out to choose the speaker later in the editor.`
    );
  }

  return speaker;
}

async function loadTopicIdsBySlugs(
  ctx: QueryCtx,
  { slugs }: { slugs: string[] }
) {
  return await Promise.all(
    slugs.map(async (slug) => {
      const topic = await getOneFrom(ctx.db, 'topics', 'by_slug', slug);

      if (!topic) {
        throw new ConvexError(
          `No topic "${slug}". Use list_all_topics to see topic slugs.`
        );
      }

      return topic._id;
    })
  );
}

/** The same YouTube or Vimeo video matches whatever form its URL takes. */
function isSameMedia(left: string, right: string) {
  const leftVideo = getVideoId(left);
  const rightVideo = getVideoId(right);

  if (leftVideo && rightVideo) {
    return (
      leftVideo.id === rightVideo.id && leftVideo.service === rightVideo.service
    );
  }

  return left.trim() === right.trim();
}

/** Checks every talk, because a retry may leave the speaker out or change it. */
async function loadTalkByMedia(
  ctx: QueryCtx,
  { mediaUrl }: { mediaUrl: string }
) {
  for await (const talk of ctx.db.query('talks')) {
    if (isSameMedia(talk.mediaUrl, mediaUrl)) {
      return talk;
    }
  }

  return null;
}

function buildTalkEditUrl(talkId: Id<'talks'>) {
  return `${getSiteUrl()}/manage/talks/${talkId}`;
}

/** Gives the model the clashing talk, so it asks instead of inventing a new title. */
async function assertTalkTitleAvailable(
  ctx: QueryCtx,
  { speakerId, title }: { speakerId: Id<'speakers'>; title: string }
) {
  const slug = slugify(title);
  const speakerTalks = await ctx.db
    .query('talks')
    .withIndex('by_speakerId_and_status', (q) => q.eq('speakerId', speakerId))
    .collect();
  const clash = speakerTalks.find((talk) => slug && talk.slug === slug);

  if (clash) {
    throw new ConvexError(
      `This speaker already has a talk titled "${clash.title}": ${buildTalkEditUrl(clash._id)}. Ask the user before creating another one under a different title.`
    );
  }
}

async function buildMcpTalkDraft(
  ctx: QueryCtx,
  { created, talk }: { created: boolean; talk: Doc<'talks'> }
) {
  const speaker = talk.speakerId
    ? await ctx.db.get('speakers', talk.speakerId)
    : null;

  return {
    created,
    talk: {
      editUrl: buildTalkEditUrl(talk._id),
      speakerName: speaker ? `${speaker.firstName} ${speaker.lastName}` : null,
      status: talk.status,
      title: talk.title,
    },
  };
}

/**
 * Create a draft talk for the admin MCP tools. A talk that already uses the
 * same video is returned unchanged, so a retry never makes a second one.
 */
export const createTalkDraftForMcp = internalMutation({
  args: {
    format: v.optional(talkFormat),
    mediaUrl: v.string(),
    scripture: v.optional(v.string()),
    speakerSlug: v.optional(v.string()),
    title: v.string(),
    topicSlugs: v.optional(v.array(v.string())),
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });
    const mediaUrl = args.mediaUrl.trim();

    if (!hasTalkTranscriptSource(mediaUrl)) {
      throw new ConvexError('mediaUrl must be a full http or https link.');
    }

    if (!args.title.trim()) {
      throw new ConvexError('title cannot be empty.');
    }

    const speaker = await loadSpeakerBySlug(ctx, { slug: args.speakerSlug });
    const topicIds = await loadTopicIdsBySlugs(ctx, {
      slugs: args.topicSlugs ?? [],
    });
    const existing = await loadTalkByMedia(ctx, { mediaUrl });

    if (existing) {
      return await buildMcpTalkDraft(ctx, { created: false, talk: existing });
    }

    if (speaker) {
      await assertTalkTitleAvailable(ctx, {
        speakerId: speaker._id,
        title: args.title,
      });
    }

    const talkId = await createTalkWithRelations(ctx, {
      format: args.format,
      mediaUrl,
      scripture: args.scripture,
      speakerId: speaker?._id,
      status: 'draft',
      title: args.title,
      topicIds,
    });
    const talk = await getOrThrow(ctx, { id: talkId, table: 'talks' });

    return await buildMcpTalkDraft(ctx, { created: true, talk });
  },
  returns: mcpTalkDraft,
});
