import type { Doc, Id } from '@/convex/_generated/dataModel';

export type Speaker = Doc<'speakers'>;
export type SpeakerId = Id<'speakers'>;

export type SpeakerListItem = Pick<
  Speaker,
  '_id' | 'firstName' | 'lastName' | 'role'
> &
  Partial<Pick<Speaker, 'slug'>>;
