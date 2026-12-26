import type { Doc, Id } from '@/convex/_generated/dataModel';

export type Topic = Doc<'topics'>;
export type TopicId = Id<'topics'>;

export type TopicListItem = Pick<Topic, '_id' | 'slug' | 'title'>;
