import type { ErrorContext, Fingerprint, SentryConfig } from './types';
import type { Value } from 'convex/values';

import { ConvexError } from 'convex/values';

import { ErrorCodes } from './constants';
import { reportUnexpectedError, toUserErrorMessage } from './user-facing';

const STATUS_TO_SHOULD_LOG: Record<number, boolean> = {
  400: false,
  401: false,
  402: true,
  403: false,
  404: false,
  409: false,
  422: false,
  429: false,
  500: true,
  501: false,
  502: true,
  503: true,
};

export function isConvexError(error: unknown): error is ConvexError<Value> {
  return error instanceof ConvexError;
}

export function getConvexErrorData(error: unknown): ErrorContext {
  if (isConvexError(error)) {
    return (error.data as ErrorContext) || {};
  }

  return {};
}

/**
 * User-facing message for toasts and forms. Convex `data.message` is shown when
 * it is not a config/internal leak; everything else is reported and replaced.
 */
export function formatErrorMessage(error: unknown): string {
  if (isConvexError(error)) {
    const data = error.data as ErrorContext;

    if (data.message && typeof data.message === 'string') {
      return toUserErrorMessage(data.message);
    }

    return 'An error occurred';
  }

  return reportUnexpectedError(error);
}

export function getSentryConfig(error: unknown): SentryConfig {
  const data = getConvexErrorData(error);
  const {
    errorCode = ErrorCodes.UNKNOWN_ERROR,
    level = 'error',
    resource = '',
    resourceId = '',
    field = '',
    statusCode,
  } = data;

  // A thrown Convex "Server Error" or a network failure is not a ConvexError and
  // carries no status, so it is always unexpected and always reported.
  const shouldLog = statusCode
    ? (STATUS_TO_SHOULD_LOG[statusCode] ?? true)
    : !isConvexError(error);

  let fingerprint: Fingerprint | undefined;

  if (isConvexError(error)) {
    fingerprint = ['convex', resource, statusCode?.toString() ?? '', errorCode];
  }

  const context: Record<string, unknown> = {
    details: { field, resource, resourceId },
  };

  const tags: Record<string, string> = {
    errorCode,
  };

  if (statusCode) {
    tags.statusCode = statusCode.toString();
  }

  return {
    context,
    fingerprint,
    level,
    shouldLog,
    tags,
  };
}
