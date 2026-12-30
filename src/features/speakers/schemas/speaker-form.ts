import { z } from 'zod';

import { speakerRoles } from '@/convex/model/speakers/validators';

export const createSpeakerSchema = z.object({
  description: z.string().optional(),
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  ministry: z.string().optional(),
  role: z.enum(speakerRoles).or(z.literal('')),
  websiteUrl: z.url('Must be a valid URL').or(z.literal('')),
});

export const updateSpeakerSchema = createSpeakerSchema.extend({
  featured: z.boolean().optional(),
  slug: z.string().trim().optional().refine(Boolean, 'Slug is required'),
});

export type CreateSpeakerFormData = z.infer<typeof createSpeakerSchema>;
export type UpdateSpeakerFormData = z.infer<typeof updateSpeakerSchema>;
