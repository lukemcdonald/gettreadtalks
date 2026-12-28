type SortDirection = 'asc' | 'desc';

export function byTitle<T extends { title: string }>(a: T, b: T): number {
  return a.title.localeCompare(b.title);
}

export function byFeatured<T extends { featured?: boolean }>(
  a: T,
  b: T
): number {
  return Number(b.featured ?? false) - Number(a.featured ?? false);
}

export function byPublishedAt<T extends { publishedAt?: number }>(
  a: T,
  b: T,
  direction: SortDirection = 'desc'
): number {
  const aTime = a.publishedAt || 0;
  const bTime = b.publishedAt || 0;
  return direction === 'desc' ? bTime - aTime : aTime - bTime;
}

export type ContentSortOption =
  | 'alphabetical'
  | 'featured'
  | 'oldest'
  | 'recent';

export function getContentComparator<
  T extends { featured?: boolean; title: string; publishedAt?: number },
>(sort: ContentSortOption = 'recent'): (a: T, b: T) => number {
  switch (sort) {
    case 'alphabetical': {
      return byTitle;
    }
    case 'featured': {
      return (a, b) => byFeatured(a, b) || byPublishedAt(a, b, 'desc');
    }
    case 'oldest': {
      return (a, b) => byPublishedAt(a, b, 'asc');
    }
    default: {
      return (a, b) => byPublishedAt(a, b, 'desc');
    }
  }
}

export type TopicSortOption = 'alphabetical' | 'least-talks' | 'most-talks';

export function getTopicComparator<
  T extends { count: number; topic: { title: string } },
>(sort: TopicSortOption = 'alphabetical'): (a: T, b: T) => number {
  switch (sort) {
    case 'most-talks': {
      return (a, b) => b.count - a.count;
    }
    case 'least-talks': {
      return (a, b) => a.count - b.count;
    }
    default: {
      return (a, b) => a.topic.title.localeCompare(b.topic.title);
    }
  }
}

export type CollectionSortOption =
  | 'alphabetical'
  | 'least-talks'
  | 'most-talks';

export function getCollectionComparator<
  T extends { talkCount: number; collection: { title: string } },
>(sort: CollectionSortOption = 'alphabetical'): (a: T, b: T) => number {
  switch (sort) {
    case 'most-talks': {
      return (a, b) => b.talkCount - a.talkCount;
    }
    case 'least-talks': {
      return (a, b) => a.talkCount - b.talkCount;
    }
    default: {
      return (a, b) => a.collection.title.localeCompare(b.collection.title);
    }
  }
}

export function byLastName<T extends { lastName: string }>(a: T, b: T): number {
  return a.lastName.localeCompare(b.lastName);
}

export type SpeakerSortOption = 'alphabetical' | 'featured';

export function getSpeakerComparator<
  T extends { featured?: boolean; lastName: string },
>(sort: SpeakerSortOption = 'alphabetical'): (a: T, b: T) => number {
  switch (sort) {
    case 'featured': {
      return (a, b) => byFeatured(a, b) || byLastName(a, b);
    }
    default: {
      return byLastName;
    }
  }
}
