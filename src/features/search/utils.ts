import type {
  CommandSearchGroup,
  CommandSearchItem,
  SearchHit,
  SearchResultType,
  SiteSearchResult,
} from '@/features/search/types';

import { NAVIGATION_LINKS } from '@/components/site-header/constants';
import { buildClipPath } from '@/features/clips/utils';
import { buildCollectionPath } from '@/features/collections/utils';
import { SEARCH_RESULT_TYPES } from '@/features/search/types';
import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';
import { buildTopicPath } from '@/features/topics/utils';

export const BROWSE_SEARCH_GROUP = 'Browse';
const FAVORITES_SEARCH_HREF = '/account/favorites';
export const OPEN_HEADER_SEARCH_EVENT = 'tread:open-header-search';
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_DROPDOWN_LIMIT = 4;
export const SEARCH_PAGE_LIMIT = 12;
export const VIEW_ALL_SEARCH_GROUP = 'view-all';

export const emptySiteSearch: SiteSearchResult = {
  clips: [],
  collections: [],
  speakers: [],
  talks: [],
  topics: [],
};

const SEARCH_GROUP_LABELS: Record<SearchResultType, string> = {
  clip: 'Clips',
  collection: 'Collections',
  page: 'Pages',
  speaker: 'Speakers',
  talk: 'Talks',
  topic: 'Topics',
};

export function formatSearchHotkeyLabel(userAgent = '') {
  return /Mac|iPhone|iPad|iPod/u.test(userAgent) ? '⌘K' : 'Ctrl K';
}

export function isSearchHotkey(event: {
  altKey: boolean;
  ctrlKey: boolean;
  key: string;
  metaKey: boolean;
  repeat?: boolean;
  shiftKey: boolean;
}) {
  if (event.altKey || event.shiftKey || event.repeat) {
    return false;
  }

  if (!(event.metaKey || event.ctrlKey)) {
    return false;
  }

  return event.key.toLowerCase() === 'k';
}

export function openHeaderSearch() {
  window.dispatchEvent(new Event(OPEN_HEADER_SEARCH_EVENT));
}

export function getSearchQuery(search?: string | string[]) {
  const value = Array.isArray(search) ? search[0] : search;

  return value?.trim() ?? '';
}

export function buildSearchPath() {
  return '/search';
}

export function buildSearchPageHref(query: string) {
  const params = new URLSearchParams({ search: query });

  return `${buildSearchPath()}?${params.toString()}`;
}

export function toSearchHits(result: SiteSearchResult): SearchHit[] {
  const talks = result.talks.map((talk) => ({
    href: buildTalkPath(talk),
    id: talk._id,
    scripture: talk.scripture,
    subtitle: getSpeakerName(talk.speaker),
    title: talk.title,
    type: 'talk' as const,
  }));

  const speakers = result.speakers.map((speaker) => ({
    href: buildSpeakerPath(speaker),
    id: speaker._id,
    subtitle: speaker.ministry,
    title: getSpeakerName(speaker),
    type: 'speaker' as const,
  }));

  const topics = result.topics.map((topic) => ({
    href: buildTopicPath(topic),
    id: topic._id,
    title: topic.title,
    type: 'topic' as const,
  }));

  const collections = result.collections.map((collection) => ({
    href: buildCollectionPath(collection),
    id: collection._id,
    title: collection.title,
    type: 'collection' as const,
  }));

  const clips = result.clips.map((clip) => ({
    href: buildClipPath(clip),
    id: clip._id,
    subtitle: getSpeakerName(clip.speaker),
    title: clip.title,
    type: 'clip' as const,
  }));

  return [...talks, ...speakers, ...topics, ...collections, ...clips];
}

export function groupSearchHits(hits: SearchHit[]) {
  return SEARCH_RESULT_TYPES.map((type) => ({
    hits: hits.filter((hit) => hit.type === type),
    label: SEARCH_GROUP_LABELS[type],
    type,
  })).filter((group) => group.hits.length > 0);
}

export function getBrowseCommandGroups(
  isSignedIn: boolean
): CommandSearchGroup[] {
  const items: CommandSearchItem[] = NAVIGATION_LINKS.map((link) => ({
    href: link.href,
    label: link.label,
    value: `browse-${link.href.slice(1)}`,
  }));

  if (isSignedIn) {
    items.push({
      href: FAVORITES_SEARCH_HREF,
      label: 'Favorites',
      value: 'browse-favorites',
    });
  }

  return [
    {
      items,
      value: BROWSE_SEARCH_GROUP,
    },
  ];
}

/** The groups to list under the header search input. Empty means no results. */
export function getHeaderSearchGroups({
  hits,
  isPending,
  isSignedIn,
  previousHits,
  value,
}: {
  hits: SearchHit[];
  isPending: boolean;
  isSignedIn: boolean;
  previousHits: SearchHit[] | null;
  value: string;
}): CommandSearchGroup[] {
  if (!value.trim()) {
    return getBrowseCommandGroups(isSignedIn);
  }

  if (!isPending) {
    return toCommandGroups(hits, value);
  }

  if (previousHits === null) {
    return getBrowseCommandGroups(isSignedIn);
  }

  return toCommandGroups(previousHits, '');
}

export function getSearchSelectionAnalytics({
  hits,
  itemValue,
  query,
}: {
  hits: SearchHit[];
  itemValue: string;
  query: string;
}) {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return null;
  }

  if (itemValue === VIEW_ALL_SEARCH_GROUP) {
    return {
      position: hits.length + 1,
      query: trimmedQuery,
      result_type: 'view_all' as const,
    };
  }

  const position = hits.findIndex((hit) => hit.id === itemValue);

  const hit = hits[position];

  if (!hit) {
    return null;
  }

  return {
    position: position + 1,
    query: trimmedQuery,
    result_type: hit.type,
  };
}

export function toCommandGroups(
  hits: SearchHit[],
  query: string
): CommandSearchGroup[] {
  const hitGroups = groupSearchHits(hits);
  const groups = hitGroups.map((group) => ({
    items: group.hits.map((hit) => ({
      href: hit.href,
      label: hit.title,
      scripture: hit.scripture,
      subtitle: hit.subtitle,
      value: hit.id,
    })),
    value: group.label,
  }));
  const trimmedQuery = query.trim();
  // The search page lists every type except pages, so page hits don't count.
  const hasMoreHits = hitGroups.some(
    (group) =>
      group.type !== 'page' && group.hits.length >= SEARCH_DROPDOWN_LIMIT
  );

  if (!(trimmedQuery && hasMoreHits)) {
    return groups;
  }

  return [
    ...groups,
    {
      items: [
        {
          href: buildSearchPageHref(trimmedQuery),
          label: 'View all results',
          value: VIEW_ALL_SEARCH_GROUP,
        },
      ],
      value: VIEW_ALL_SEARCH_GROUP,
    },
  ];
}
