import { ConvexError } from 'convex/values';

import { ErrorCodes } from '../../src/services/errors/constants';

export { ErrorCodes } from '../../src/services/errors/constants';

const ERRORS_BY_STATUS = {
  401: { errorCode: ErrorCodes.AUTH_REQUIRED, level: 'warning' },
  403: { errorCode: ErrorCodes.FORBIDDEN, level: 'warning' },
  404: { errorCode: ErrorCodes.NOT_FOUND, level: 'warning' },
  409: { errorCode: ErrorCodes.DUPLICATE_SLUG, level: 'warning' },
  422: { errorCode: ErrorCodes.VALIDATION_FAILED, level: 'warning' },
  500: { errorCode: ErrorCodes.SERVER_ERROR, level: 'error' },
} as const;

interface ErrorDetails {
  cause?: string;
  field?: string;
  resource?: string;
  resourceId?: string;
}

/** Prefer the named helpers below for common errors. */
export function throwConvexError(
  statusCode: keyof typeof ERRORS_BY_STATUS,
  message: string,
  details?: ErrorDetails
): never {
  throw new ConvexError({
    message,
    ...ERRORS_BY_STATUS[statusCode],
    statusCode,
    ...details,
  });
}

export function throwAuthRequired(message?: string): never {
  throwConvexError(401, message ?? 'Authentication required');
}

export function throwForbidden(message?: string): never {
  throwConvexError(403, message ?? 'Forbidden');
}

export function throwNotFound(
  message?: string,
  details?: Pick<ErrorDetails, 'resource' | 'resourceId'>
): never {
  throwConvexError(404, message ?? 'Resource not found', details);
}

export function throwDuplicateSlug(message?: string, field?: string): never {
  throwConvexError(409, message ?? 'Resource already exists', { field });
}

export function throwValidationError(message: string, field?: string): never {
  throwConvexError(422, message, { field });
}
