import type { Doc } from '../../_generated/dataModel';

import { getManyFrom, getOneFrom } from 'convex-helpers/server/relationships';
import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { throwDuplicateSlug, throwValidationError } from '../../lib/errors';
import {
  clearNullFields,
  deleteAll,
  getOrThrow,
  slugExists,
  slugify,
} from '../../lib/utils';
import { requireAdmin } from '../auth/helpers';
import { speakerRoleType } from './validators';

/**
 * Create a new speaker.
 */
export const createSpeaker = mutation({
  args: {
    description: v.optional(v.string()),
    firstName: v.string(),
    lastName: v.string(),
    ministry: v.optional(v.string()),
    role: v.optional(speakerRoleType),
    websiteUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    if (!args.firstName.trim()) {
      throwValidationError('First name cannot be empty', 'firstName');
    }

    if (!args.lastName.trim()) {
      throwValidationError('Last name cannot be empty', 'lastName');
    }

    const slug = slugify(`${args.firstName} ${args.lastName}`);

    if (
      await slugExists(ctx, {
        slug,
        table: 'speakers',
      })
    ) {
      throwDuplicateSlug('Speaker with this name already exists', 'firstName');
    }

    return await ctx.db.insert('speakers', {
      ...args,
      slug,
    });
  },
  returns: v.id('speakers'),
});

/**
 * Destroy a speaker (permanently delete from database with reference checks).
 */
export const destroySpeaker = mutation({
  args: {
    speakerId: v.id('speakers'),
  },
  handler: async (ctx, args) => {
    const { speakerId } = args;

    await requireAdmin(ctx);

    await getOrThrow(ctx, {
      id: speakerId,
      table: 'speakers',
    });

    // Prevent deletion if speaker has associated content
    const talksWithSpeaker = await getOneFrom(
      ctx.db,
      'talks',
      'by_speakerId_and_status',
      speakerId,
      'speakerId'
    );

    if (talksWithSpeaker) {
      throwValidationError(
        'Cannot delete speaker: speaker has associated talks'
      );
    }

    const clipsWithSpeaker = await getOneFrom(
      ctx.db,
      'clips',
      'by_speakerId',
      speakerId
    );

    if (clipsWithSpeaker) {
      throwValidationError(
        'Cannot delete speaker: speaker has associated clips'
      );
    }

    // Clean up user favorites before deleting speaker
    const favorites = await getManyFrom(
      ctx.db,
      'userFavoriteSpeakers',
      'by_speakerId',
      speakerId
    );

    await deleteAll(ctx, { items: favorites });

    await ctx.db.delete(speakerId);

    return null;
  },
  returns: v.null(),
});

/**
 * Update an existing speaker.
 */
export const updateSpeaker = mutation({
  args: {
    description: v.optional(v.nullable(v.string())),
    featured: v.optional(v.boolean()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    ministry: v.optional(v.nullable(v.string())),
    role: v.optional(v.nullable(speakerRoleType)),
    slug: v.optional(v.string()),
    speakerId: v.id('speakers'),
    websiteUrl: v.optional(v.nullable(v.string())),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const { slug: rawSlug, speakerId, ...rest } = args;
    const updates: Partial<Doc<'speakers'>> = clearNullFields(rest);

    const speaker = await getOrThrow(ctx, {
      id: speakerId,
      table: 'speakers',
    });

    if (updates.firstName !== undefined && !updates.firstName.trim()) {
      throwValidationError('First name cannot be empty', 'firstName');
    }

    if (updates.lastName !== undefined && !updates.lastName.trim()) {
      throwValidationError('Last name cannot be empty', 'lastName');
    }

    // Use explicit slug if provided, otherwise keep existing slug
    if (rawSlug !== undefined) {
      const newSlug = slugify(rawSlug);

      if (!newSlug) {
        throwValidationError('Slug cannot be empty', 'slug');
      }

      if (newSlug !== speaker.slug) {
        if (
          await slugExists(ctx, {
            excludeId: speakerId,
            slug: newSlug,
            table: 'speakers',
          })
        ) {
          throwDuplicateSlug('A speaker with this slug already exists', 'slug');
        }

        updates.slug = newSlug;
      }
    }

    updates.updatedAt = Date.now();

    await ctx.db.patch(speakerId, updates);

    return speakerId;
  },
  returns: v.id('speakers'),
});
