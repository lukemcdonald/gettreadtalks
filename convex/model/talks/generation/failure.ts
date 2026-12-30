import { ConvexError } from 'convex/values';

import { reportSentryException } from '../../../lib/sentry';
import { formatErrorMessage } from '../../../lib/utils';
import { STUDY_GENERATE_MESSAGES, SUMMARY_GENERATE_MESSAGES } from './messages';

function isConflictError(error: unknown) {
  return (
    error instanceof ConvexError &&
    (error.data as { statusCode?: number }).statusCode === 409
  );
}

/** Reports the cause, since the admin sees only that the service failed. */
export async function reportGenerateError(
  error: unknown,
  step: 'details' | 'study' | 'summary'
) {
  await reportSentryException({
    message: `Failed to draft talk ${step}: ${formatErrorMessage(error)}`,
    tags: { draftStep: step },
  });
}

/** A conflict means an admin saved their own text while the draft was being written. */
export async function toGenerateFailure(
  error: unknown,
  step: 'study' | 'summary'
) {
  const messages =
    step === 'study' ? STUDY_GENERATE_MESSAGES : SUMMARY_GENERATE_MESSAGES;
  const errorCode = isConflictError(error)
    ? 'ALREADY_REVIEWED'
    : 'UPSTREAM_ERROR';

  if (errorCode === 'UPSTREAM_ERROR') {
    await reportGenerateError(error, step);
  }

  return {
    errorCode,
    message: messages[errorCode],
    status: 'failed' as const,
  };
}
