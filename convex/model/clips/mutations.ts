import type { Doc } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { throwValidationError } from '../../lib/errors';
import { getPublishedAt } from '../../lib/publishedAt';
import { clearNullFields, generateSlug, getOrThrow } from '../../lib/utils';
import { statusType } from '../../lib/validators';
import { requireAdmin } from '../auth/helpers';
import { deleteClipWithRelations } from './helpers';

function assertClipPublishable(clip: { mediaUrl: string; title: string }) {
  if (!clip.title.trim()) {
    throwValidationError('Title is required to publish', 'title');
  }

  if (!clip.mediaUrl.trim()) {
    throwValidationError('Media URL is required to publish', 'mediaUrl');
  }
}

/**
 * Publish a clip. The first publish sets its publish date; later ones keep it.
 */
export const publishClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, { clipId }) => {
    await requireAdmin(ctx);

    const clip = await getOrThrow(ctx, { id: clipId, table: 'clips' });

    assertClipPublishable(clip);

    await ctx.db.patch(clipId, {
      publishedAt: getPublishedAt({
        currentPublishedAt: clip.publishedAt,
        status: 'published',
        wasPublished: clip.status === 'published',
      }),
      status: 'published',
      updatedAt: Date.now(),
    });

    return null;
  },
  returns: v.null(),
});

/**
 * Take a clip off the site. Its publish date stays for the next publish.
 */
export const unpublishClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, { clipId }) => {
    await requireAdmin(ctx);
    await getOrThrow(ctx, { id: clipId, table: 'clips' });
    await ctx.db.patch(clipId, { status: 'draft', updatedAt: Date.now() });

    return null;
  },
  returns: v.null(),
});

export const destroyClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, args) => {
    const { clipId } = args;

    await requireAdmin(ctx);

    await getOrThrow(ctx, {
      id: clipId,
      table: 'clips',
    });

    await deleteClipWithRelations(ctx, clipId);

    return null;
  },
  returns: v.null(),
});

export const createClip = mutation({
  args: {
    description: v.optional(v.string()),
    mediaUrl: v.string(),
    speakerId: v.optional(v.id('speakers')),
    status: v.optional(statusType),
    talkId: v.optional(v.id('talks')),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const title = args.title?.trim() ?? '';
    const status = args.status ?? 'draft';

    if (status === 'published') {
      assertClipPublishable({ mediaUrl: args.mediaUrl, title });
    }

    // A draft with no title has no slug, so no public URL, until it gets one.
    const slug = title
      ? await generateSlug(ctx, { baseText: title, table: 'clips' })
      : '';

    return await ctx.db.insert('clips', {
      ...args,
      publishedAt: getPublishedAt({ status }),
      slug,
      status,
      title,
    });
  },
  returns: v.id('clips'),
});

export const updateClip = mutation({
  args: {
    clipId: v.id('clips'),
    description: v.optional(v.nullable(v.string())),
    mediaUrl: v.optional(v.string()),
    speakerId: v.optional(v.nullable(v.id('speakers'))),
    status: v.optional(statusType),
    talkId: v.optional(v.nullable(v.id('talks'))),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const { clipId, status, ...rest } = args;
    const updates: Partial<Doc<'clips'>> = clearNullFields(rest);

    const clip = await getOrThrow(ctx, {
      id: clipId,
      table: 'clips',
    });

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if ((status ?? clip.status) === 'published') {
      assertClipPublishable({ ...clip, ...updates });
    }

    // A new title moves the slug, and a clip without one gets one. The edit form
    // sends the title on every save, so an unchanged title keeps the public URL.
    if (updates.title && (updates.title !== clip.title || !clip.slug)) {
      const newSlug = await generateSlug(ctx, {
        baseText: updates.title,
        excludeId: clipId,
        table: 'clips',
      });

      if (newSlug !== clip.slug) {
        updates.slug = newSlug;
      }
    }

    if (status !== undefined) {
      updates.status = status;
      updates.publishedAt = getPublishedAt({
        currentPublishedAt: clip.publishedAt,
        status: updates.status,
        wasPublished: clip.status === 'published',
      });
    }

    updates.updatedAt = Date.now();

    await ctx.db.patch(clipId, updates);

    return clipId;
  },
  returns: v.id('clips'),
});
