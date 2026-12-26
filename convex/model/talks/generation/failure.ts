import type {
  STUDY_GENERATE_MESSAGES,
  SUMMARY_GENERATE_MESSAGES,
} from './messages';

import { ConvexError } from 'convex/values';

function isConflictError(error: unknown) {
  return (
    error instanceof ConvexError &&
    (error.data as { statusCode?: number }).statusCode === 409
  );
}

/** A conflict means an admin saved their own text while the draft was being written. */
export function toGenerateFailure(
  error: unknown,
  messages: typeof STUDY_GENERATE_MESSAGES | typeof SUMMARY_GENERATE_MESSAGES
) {
  const errorCode = isConflictError(error)
    ? 'ALREADY_REVIEWED'
    : 'UPSTREAM_ERROR';

  return {
    errorCode,
    message: messages[errorCode],
    status: 'failed' as const,
  };
}
