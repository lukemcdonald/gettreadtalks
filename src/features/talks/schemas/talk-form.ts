import { zid } from 'convex-helpers/server/zod4';
import { z } from 'zod';

import { isFutureUtcDate, parseUtcDate } from '@/convex/lib/publishedAt';
import { talkFormats } from '@/convex/model/talks/validators';

const publishDateSchema = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || parseUtcDate(value) !== undefined, {
    error: 'Enter a valid date',
  })
  .refine((value) => !value || !isFutureUtcDate(value), {
    error: 'Publish date cannot be in the future',
  });

/**
 * Zod schema for talk form validation.
 * Works with React Hook Form which passes typed values directly (not FormData).
 */
export const talkFormSchema = z.object({
  collectionId: zid('collections').optional(),
  collectionOrder: z.number().optional(),
  featured: z.boolean().default(false),
  format: z.enum(talkFormats).or(z.literal('')),
  mediaUrl: z.url('Please enter a valid URL'),
  publishedAt: publishDateSchema,
  scripture: z.string().optional(),
  slug: z.string().trim().optional(),
  speakerId: zid('speakers').optional(),
  title: z
    .string()
    .trim()
    .refine((value) => value === '' || value.length >= 2, {
      error: 'Title must be at least 2 characters',
    }),
  topicIds: z.array(zid('topics')).default([]),
});

/**
 * Type inferred from the talk form schema.
 */
export type TalkFormData = z.infer<typeof talkFormSchema>;

export function getTalkCreateFormValues() {
  return {
    collectionId: undefined,
    collectionOrder: undefined,
    featured: false,
    format: '' as const,
    mediaUrl: '',
    publishedAt: '',
    scripture: '',
    speakerId: undefined,
    title: '',
    topicIds: [],
  };
}

export function toCreateTalkInput(data: TalkFormData) {
  const { format, publishedAt, ...talk } = data;

  return {
    ...talk,
    ...(format ? { format } : {}),
    publishedAt: publishedAt ? parseUtcDate(publishedAt) : undefined,
  };
}
