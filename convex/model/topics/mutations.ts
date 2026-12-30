import type { Doc } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { throwNotFound, throwValidationError } from '../../lib/errors';
import { generateSlug } from '../../lib/utils';
import { requireAdmin } from '../auth/helpers';

export const createTopic = mutation({
  args: {
    description: v.optional(v.string()),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    if (!args.title.trim()) {
      throwValidationError('Title cannot be empty', 'title');
    }

    const slug = await generateSlug(ctx, {
      baseText: args.title,
      table: 'topics',
    });

    return await ctx.db.insert('topics', {
      ...args,
      slug,
    });
  },
  returns: v.id('topics'),
});

export const destroyTopic = mutation({
  args: {
    id: v.id('topics'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const topic = await ctx.db.get('topics', args.id);

    if (!topic) {
      throwNotFound('Topic not found', {
        resource: 'topic',
        resourceId: args.id,
      });
    }

    const talkOnTopic = await ctx.db
      .query('talksOnTopics')
      .withIndex('by_topicId', (q) => q.eq('topicId', args.id))
      .first();

    if (talkOnTopic) {
      throwValidationError('Cannot delete topic: topic has associated talks');
    }

    await ctx.db.delete(args.id);

    return null;
  },
  returns: v.null(),
});

export const updateTopic = mutation({
  args: {
    description: v.optional(v.string()),
    id: v.id('topics'),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const { id, ...rest } = args;
    const updates: Partial<Doc<'topics'>> = rest;

    if (updates.description === '') {
      updates.description = undefined;
    }

    const topic = await ctx.db.get('topics', id);

    if (!topic) {
      throwNotFound('Topic not found', { resource: 'topic', resourceId: id });
    }

    if (updates.title !== undefined) {
      if (!updates.title.trim()) {
        throwValidationError('Title cannot be empty', 'title');
      }

      // The edit form sends the title on every save, so an unchanged title keeps the public URL.
      if (updates.title !== topic.title) {
        updates.slug = await generateSlug(ctx, {
          baseText: updates.title,
          excludeId: id,
          table: 'topics',
        });
      }
    }

    updates.updatedAt = Date.now();

    await ctx.db.patch(id, updates);

    return id;
  },
  returns: v.id('topics'),
});
