import { z } from 'zod';

export const collectionFormSchema = z.object({
  description: z.string().optional(),
  slug: z.string().optional(),
  title: z.string().trim().min(1, 'Title is required'),
  url: z.url('Must be a valid URL').or(z.literal('')),
});

/** The create form has no slug field; the edit form does, and a page needs one. */
export const updateCollectionSchema = collectionFormSchema.extend({
  slug: z.string().trim().optional().refine(Boolean, 'Slug is required'),
});

export type CollectionFormData = z.infer<typeof collectionFormSchema>;
