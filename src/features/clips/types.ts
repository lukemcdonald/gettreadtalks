import type { api } from '@/convex/_generated/api';
import type { Doc, Id } from '@/convex/_generated/dataModel';
import type { FunctionReturnType } from 'convex/server';

export type Clip = Doc<'clips'>;
export type ClipId = Id<'clips'>;

export type ClipWithSpeaker = FunctionReturnType<
  typeof api.clips.listClips
>['page'][number];

export type AdminClip = FunctionReturnType<
  typeof api.clips.listAllClips
>['page'][number];
