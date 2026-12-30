import type { Doc, Id, TableNames } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import type { PaginationOptions, PaginationResult } from 'convex/server';

import { asyncMap } from 'convex-helpers';
import { getOneFrom } from 'convex-helpers/server/relationships';

import { privateTalkFields } from '../model/talks/validators';
import { throwNotFound, throwValidationError } from './errors';

export function formatErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown error';
}

/** Slugs keep only these characters, so text with none of them has no public URL. */
export const SLUG_TEXT_MESSAGE =
  'Use at least one letter from A to Z or a number, so the page gets an address';

export function slugify(text: string | undefined | null): string {
  if (!text) {
    return '';
  }

  return text
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replaceAll(/[^\w\s-]/gu, '')
    .replaceAll(/[\s_-]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
}

// Tables that have a 'by_slug' index
type SlugTable =
  | 'affiliateLinks'
  | 'clips'
  | 'collections'
  | 'speakers'
  | 'talks'
  | 'topics';

export async function slugExists(
  ctx: QueryCtx | MutationCtx,
  args: {
    excludeId?: string;
    slug: string;
    table: SlugTable;
  }
): Promise<boolean> {
  const existing = await getOneFrom(ctx.db, args.table, 'by_slug', args.slug);

  return existing !== null && existing._id !== args.excludeId;
}

/** Find a speaker's talk by slug. Talk slugs are unique per speaker, not globally. */
export async function loadTalkBySpeakerAndSlug(
  ctx: QueryCtx | MutationCtx,
  args: {
    excludeId?: Id<'talks'>;
    slug: string;
    speakerId: Id<'speakers'>;
  }
) {
  const speakerTalks = await ctx.db
    .query('talks')
    .withIndex('by_speakerId_and_status', (q) =>
      q.eq('speakerId', args.speakerId)
    )
    .collect();

  return (
    speakerTalks.find(
      (talk) => talk.slug === args.slug && talk._id !== args.excludeId
    ) ?? null
  );
}

export async function talkSlugExistsForSpeaker(
  ctx: QueryCtx | MutationCtx,
  args: Parameters<typeof loadTalkBySpeakerAndSlug>[1]
) {
  return (await loadTalkBySpeakerAndSlug(ctx, args)) !== null;
}

export async function generateSlug(
  ctx: QueryCtx | MutationCtx,
  args: {
    baseText: string;
    excludeId?: string;
    table: SlugTable;
  }
) {
  const baseSlug = slugify(args.baseText);

  if (!baseSlug) {
    throwValidationError(SLUG_TEXT_MESSAGE, 'title');
  }

  let candidateSlug = baseSlug;
  let counter = 2;

  while (
    // oxlint-disable-next-line no-await-in-loop -- each candidate depends on the previous uniqueness check
    await slugExists(ctx, {
      excludeId: args.excludeId,
      slug: candidateSlug,
      table: args.table,
    })
  ) {
    candidateSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  return candidateSlug;
}

/** The document for an id typed into a URL, or null when the id is malformed or gone. */
export async function loadById<T extends TableNames>(
  ctx: QueryCtx,
  args: { id: string; table: T }
): Promise<Doc<T> | null> {
  const id = ctx.db.normalizeId(args.table, args.id);

  return id ? await ctx.db.get(args.table, id) : null;
}

export async function getOrThrow<T extends TableNames>(
  ctx: QueryCtx | MutationCtx,
  args: {
    id: Id<T>;
    table: T;
  }
): Promise<Doc<T>> {
  const entity = await ctx.db.get(args.table, args.id);

  if (!entity) {
    throwNotFound(`${args.table} not found`, {
      resource: args.table,
      resourceId: args.id,
    });
  }

  return entity;
}

// Keep each read inside a normal Convex page, and stop a scan that never fills.
const MAX_PAGE_READS = 50;
const MAX_READ_SIZE = 1000;

/**
 * Read until the page holds `numItems` rows, or the source is done.
 * A filtered source can return a short or empty page before its last one.
 */
export async function loadFullPage<TItem>(
  loadPage: (
    paginationOpts: PaginationOptions
  ) => Promise<PaginationResult<TItem>>,
  paginationOpts: PaginationOptions
): Promise<PaginationResult<TItem>> {
  const target = paginationOpts.numItems;
  const page: TItem[] = [];
  const readCap = Number.isFinite(target)
    ? MAX_PAGE_READS
    : Number.POSITIVE_INFINITY;
  let { cursor } = paginationOpts;
  let isDone = false;
  let continueCursor = '';

  for (
    let read = 0;
    page.length < target && !isDone && read < readCap;
    read += 1
  ) {
    const numItems = Math.min(MAX_READ_SIZE, target - page.length);
    // oxlint-disable-next-line no-await-in-loop -- the next cursor depends on this page
    const result = await loadPage({
      ...paginationOpts,
      cursor,
      numItems,
    });

    page.push(...result.page);
    ({ continueCursor, isDone } = result);

    if (continueCursor === cursor) {
      break;
    }

    cursor = continueCursor;
  }

  return {
    continueCursor,
    isDone,
    page,
  };
}

/** loadFullPage pages a paginated query; loadUntilFull reads an async stream (e.g. a search index). */
export async function loadUntilFull<T>(
  source: AsyncIterable<T>,
  accept: (item: T) => Promise<boolean> | boolean,
  limit: number
): Promise<T[]> {
  const page: T[] = [];

  for await (const item of source) {
    // oxlint-disable-next-line no-await-in-loop -- stop once the page is full
    if (!(await accept(item))) {
      continue;
    }

    page.push(item);

    if (page.length >= limit) {
      break;
    }
  }

  return page;
}

export function paginateArray<T>(
  items: T[],
  cursor: string | null,
  numItems: number
): { continueCursor: string; isDone: boolean; page: T[] } {
  const startIndex = cursor ? Math.trunc(Number(cursor)) : 0;
  const endIndex = startIndex + numItems;
  const page = items.slice(startIndex, endIndex);
  const hasMore = endIndex < items.length;

  return {
    continueCursor: hasMore ? endIndex.toString() : '',
    isDone: !hasMore,
    page,
  };
}

export async function deleteAll<T extends { _id: Id<TableNames> }>(
  ctx: MutationCtx,
  args: { items: T[] }
): Promise<void> {
  await Promise.all(args.items.map((item) => ctx.db.delete(item._id)));
}

type NullsCleared<T> = {
  [K in keyof T]: null extends T[K] ? Exclude<T[K], null> | undefined : T[K];
};

/** Turns null, which asks to clear a field, into the undefined that `ctx.db.patch` removes. */
export function clearNullFields<T extends object>(updates: T): NullsCleared<T> {
  return Object.fromEntries(
    Object.entries(updates).map(([key, value]) => [key, value ?? undefined])
  ) as NullsCleared<T>;
}

/** Drops the admin-only fields before a talk leaves a public query. */
export function toPublicTalk<T extends object>(talk: T): T {
  return Object.fromEntries(
    Object.entries(talk).filter(([key]) => !(key in privateTalkFields))
  ) as T;
}

/**
 * Attach each item's speaker, or null when it has none yet (draft talks).
 */
export async function enrichWithSpeaker<
  T extends { speakerId?: Id<'speakers'> },
>(
  ctx: QueryCtx,
  args: { items: T[] }
): Promise<(T & { speaker: Doc<'speakers'> | null })[]> {
  return await asyncMap(args.items, async (item: T) => {
    const speaker = item.speakerId
      ? await ctx.db.get('speakers', item.speakerId)
      : null;

    return { ...toPublicTalk(item), speaker };
  });
}
