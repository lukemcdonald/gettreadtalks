import 'server-only';
import type { ActionResult } from '@/lib/forms/types';
import type { ZodType } from 'zod';

import { updateTag } from 'next/cache';

import { toConvexFormErrors, toZodFormErrors } from '@/lib/forms/validation';
import { requireAdminUser } from '@/services/auth/server';

/** Every public page that can show a talk or clip, for writes that change what is live. */
export const PUBLIC_CONTENT_TAGS = [
  'clips',
  'collections',
  'speakers',
  'talks',
  'topics',
];

/**
 * Admin form action flow: require admin, parse with Zod, run the mutation,
 * then invalidate `tags`. Validation and Convex errors come back as form errors.
 */
export async function runAdminFormAction<TInput, TResult>({
  data,
  mutate,
  schema,
  tags,
}: {
  data: unknown;
  mutate: (input: TInput) => Promise<TResult>;
  schema: ZodType<TInput>;
  tags: string[];
}): Promise<ActionResult<TResult>> {
  await requireAdminUser();

  const parsed = schema.safeParse(data);

  if (!parsed.success) {
    return {
      errors: toZodFormErrors(parsed.error),
      success: false,
    };
  }

  try {
    const result = await mutate(parsed.data);

    for (const tag of tags) {
      updateTag(tag);
    }

    return {
      data: result,
      success: true,
    };
  } catch (error) {
    return {
      errors: toConvexFormErrors(error),
      success: false,
    };
  }
}
