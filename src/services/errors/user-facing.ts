import type { ErrorReportOptions } from './types';

import { IS_DEV } from '@/constants/env';

import { captureException } from './client';

export const USER_ERROR_MESSAGE = 'Something went wrong. Please try again.';

const DEVELOPER_DETAIL =
  /(?:\n\s+at\s+|environment variable|is not set|not configured|NEXT_PUBLIC_[A-Z0-9_]+|[A-Z][A-Z0-9_]*_(?:DSN|KEY|SECRET|TOKEN|URL)\b|process\.env)/u;

const reported = new Set<string>();

/** Report an unexpected error once, log it in development, and return a safe user message. */
export function reportUnexpectedError(
  error: unknown,
  options: ErrorReportOptions = {}
): string {
  const detail = error instanceof Error ? error.message : String(error);
  const key = [...(options.fingerprint ?? []), detail].join(':');

  if (!reported.has(key)) {
    reported.add(key);

    if (IS_DEV) {
      console.error(error);
    }

    captureException(
      error instanceof Error ? error : new Error(detail),
      options
    );
  }

  return USER_ERROR_MESSAGE;
}

/** The message itself, or a generic one when it would show config or a stack trace. */
export function toUserErrorMessage(message: string): string {
  return DEVELOPER_DETAIL.test(message)
    ? reportUnexpectedError(message)
    : message;
}
