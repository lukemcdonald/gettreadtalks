import 'server-only';
import type { ActionResult } from '@/lib/forms/types';
import type { ZodType } from 'zod';

import { updateTag } from 'next/cache';

import { toConvexFormErrors, toZodFormErrors } from '@/lib/forms/validation';
import { requireAdminUser } from '@/services/auth/server';

const CONTENT_TAGS = [
  'clips',
  'collections',
  'form-options',
  'speakers',
  'talks',
  'topics',
];

/** Content appears inside other content, so any admin write refreshes all of it. */
export function refreshContent() {
  for (const tag of CONTENT_TAGS) {
    updateTag(tag);
  }
}

/**
 * Admin form action flow: require admin, parse with Zod, run the mutation,
 * then refresh all content. Validation and Convex errors come back as form errors.
 */
export async function runAdminFormAction<TInput, TResult>({
  data,
  mutate,
  schema,
}: {
  data: unknown;
  mutate: (input: TInput) => Promise<TResult>;
  schema: ZodType<TInput>;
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

    refreshContent();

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
