import { literals } from 'convex-helpers/validators';
import { v } from 'convex/values';

export const speakerRoles = [
  'Apologist',
  'Author',
  'Blogger',
  'Evangelist',
  'Instructor',
  'Minister',
  'Missionary',
  'Musician',
  'Pastor',
  'Theologian',
] as const;

export type SpeakerRole = (typeof speakerRoles)[number];

export const speakerRoleType = literals(...speakerRoles);

/** The speaker fields shown beside a talk or clip in a list. */
export const speakerSummaryValidator = v.object({
  firstName: v.string(),
  lastName: v.string(),
  slug: v.string(),
});
