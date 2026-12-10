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
  speakerId: z
    .string({ error: 'Speaker is required' })
    .min(1, 'Speaker is required')
    .pipe(zid('speakers')),
  status: z
    .enum(['approved', 'archived', 'backlog', 'published'])
    .default('backlog'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters'),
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
    format: 'sermon' as const,
    mediaUrl: '',
    publishedAt: '',
    scripture: '',
    speakerId: undefined,
    status: 'backlog' as const,
    title: '',
    topicIds: [],
  };
}

/** Create also carries a transcript, or a still-processing job, fetched before the talk existed. */
export const createTalkFormSchema = talkFormSchema.extend({
  prefetchedTranscript: z
    .object({
      jobId: z.string().optional(),
      mediaUrl: z.string(),
      serviceUrl: z.string().optional(),
      sourceDescription: z.string().optional(),
      sourceTitle: z.string().optional(),
      text: z.string().optional(),
    })
    .optional(),
});

export type CreateTalkFormData = z.infer<typeof createTalkFormSchema>;

export function toCreateTalkInput(data: CreateTalkFormData) {
  const { format, publishedAt, ...talk } = data;

  return {
    ...talk,
    ...(format ? { format } : {}),
    publishedAt: publishedAt ? parseUtcDate(publishedAt) : undefined,
  };
}
