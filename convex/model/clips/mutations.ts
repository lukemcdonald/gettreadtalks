import type { Doc } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { throwValidationError } from '../../lib/errors';
import { getPublishedAt } from '../../lib/publishedAt';
import { generateSlug, getOrThrow, toWritableStatus } from '../../lib/utils';
import { statusType } from '../../lib/validators';
import { requireAdmin } from '../auth/helpers';
import { deleteClipWithRelations } from './helpers';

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

    if (!clip.title.trim()) {
      throwValidationError('Title is required to publish', 'title');
    }

    if (!clip.mediaUrl.trim()) {
      throwValidationError('Media URL is required to publish', 'mediaUrl');
    }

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

/**
 * Destroy a clip (permanently delete from database).
 */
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

/**
 * Create a new clip.
 */
export const createClip = mutation({
  args: {
    description: v.optional(v.string()),
    mediaUrl: v.string(),
    speakerId: v.optional(v.id('speakers')),
    status: v.optional(statusType),
    talkId: v.optional(v.id('talks')),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    if (!args.title.trim()) {
      throwValidationError('Title cannot be empty', 'title');
    }

    const slug = await generateSlug(ctx, {
      baseText: args.title,
      table: 'clips',
    });

    const status = args.status ? toWritableStatus(args.status) : 'draft';

    return await ctx.db.insert('clips', {
      ...args,
      publishedAt: getPublishedAt({ status }),
      slug,
      status,
    });
  },
  returns: v.id('clips'),
});

/**
 * Update an existing clip.
 */
export const updateClip = mutation({
  args: {
    clipId: v.id('clips'),
    description: v.optional(v.string()),
    mediaUrl: v.optional(v.string()),
    speakerId: v.optional(v.id('speakers')),
    status: v.optional(statusType),
    talkId: v.optional(v.id('talks')),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const { clipId, status, ...rest } = args;
    const updates: Partial<Doc<'clips'>> = rest;

    const clip = await getOrThrow(ctx, {
      id: clipId,
      table: 'clips',
    });

    // If title changed, update slug
    if (updates.title !== undefined) {
      if (!updates.title.trim()) {
        throwValidationError('Title cannot be empty', 'title');
      }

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
      updates.status = toWritableStatus(status);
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
