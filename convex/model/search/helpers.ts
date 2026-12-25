import type { QueryCtx } from '../../_generated/server';
import type { PublishStateFilter, StatusFilterType } from '../../lib/types';
import type { PaginationOptions, PaginationResult } from 'convex/server';

import { paginationOptsValidator } from 'convex/server';
import { v } from 'convex/values';

import { paginateSearchOrList } from '../../lib/utils';
import { publishStateFilter } from '../../lib/validators/shared';
import { requireAdmin } from '../auth/helpers';
import { normalizeSearchQuery } from './normalize';

export { normalizeSearchQuery } from './normalize';

export interface AdminListPageArgs {
  paginationOpts: PaginationOptions;
  search?: string;
  status: PublishStateFilter;
}

export interface SearchArgs {
  limit: number;
  queryText: string;
}

export type StatusSearchArgs = SearchArgs & {
  status?: StatusFilterType;
};

export const adminListArgs = {
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
  status: v.optional(publishStateFilter),
};

export const DEFAULT_SEARCH_LIMIT = 12;
export const LIST_SEARCH_LIMIT = 100;
/** Extra matches to read when unpublished ones are filtered out afterward. */
export const UNFILTERED_SEARCH_MULTIPLIER = 3;

/** Clamp a requested limit to 1..LIST_SEARCH_LIMIT. Invalid values use the default. */
export function normalizeSearchLimit(limit: number | undefined) {
  if (limit === undefined || !Number.isFinite(limit)) {
    return DEFAULT_SEARCH_LIMIT;
  }

  return Math.min(LIST_SEARCH_LIMIT, Math.max(1, Math.floor(limit)));
}

export function searchPhrases(query: string) {
  const normalized = normalizeSearchQuery(query);

  if (!normalized) {
    return [];
  }

  const phrases = [normalized];

  for (const token of normalized.split(' ')) {
    if (!phrases.includes(token)) {
      phrases.push(token);
    }
  }

  return phrases;
}

export function searchTitleQuery(queryText: string, status?: StatusFilterType) {
  return <
    T extends {
      eq: (field: 'status', value: Exclude<StatusFilterType, 'all'>) => T;
    },
  >(q: {
    search: (field: 'title', value: string) => T;
  }) => {
    const searched = q.search('title', queryText);

    if (status && status !== 'all') {
      return searched.eq('status', status);
    }

    return searched;
  };
}

export function uniqueById<T extends { _id: string }>(items: T[]) {
  const seen = new Set<string>();
  const unique: T[] = [];

  for (const item of items) {
    if (seen.has(item._id)) {
      continue;
    }

    seen.add(item._id);
    unique.push(item);
  }

  return unique;
}

export async function listAllAdmin<T, TPage>(
  ctx: QueryCtx,
  args: {
    enrich: (page: T[]) => Promise<TPage[]>;
    listPage: () => Promise<PaginationResult<T>>;
    paginationOpts: PaginationOptions;
    search?: string;
    searchItems: (queryText: string) => Promise<T[]>;
  }
): Promise<PaginationResult<TPage>> {
  await requireAdmin(ctx);

  const queryText = normalizeSearchQuery(args.search ?? '');
  const result = await paginateSearchOrList({
    listPage: args.listPage,
    paginationOpts: args.paginationOpts,
    queryText,
    search: () => args.searchItems(queryText),
  });

  return {
    ...result,
    page: await args.enrich(result.page),
  };
}
