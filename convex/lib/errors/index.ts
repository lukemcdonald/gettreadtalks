import type { ErrorData, HttpStatusCode } from './types';
import type { Value } from 'convex/values';

import { ConvexError } from 'convex/values';

import { STATUS_TO_ERROR_CODE, STATUS_TO_LEVEL } from './constants';

export type {
  ErrorCode,
  ErrorData,
  HttpStatusCode,
  SeverityLevel,
} from './types';

export { ErrorCodes } from '../../../src/services/errors/constants';

export function createConvexError(
  message: string,
  data?: ErrorData
): ConvexError<Value> {
  return new ConvexError({ message, ...data });
}

/** Prefer the named helpers below for common errors. */
export function throwConvexError(
  statusCode: HttpStatusCode,
  message: string,
  data?: Omit<ErrorData, 'errorCode' | 'statusCode' | 'level'>
): never {
  const errorCode = STATUS_TO_ERROR_CODE[statusCode];
  const level = STATUS_TO_LEVEL[statusCode];

  throw createConvexError(message, {
    errorCode,
    level,
    statusCode,
    ...data,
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
  data?: Pick<ErrorData, 'resource' | 'resourceId'>
): never {
  throwConvexError(404, message ?? 'Resource not found', data);
}

export function throwDuplicateSlug(message?: string, field?: string): never {
  throwConvexError(409, message ?? 'Resource already exists', { field });
}

export function throwValidationError(message: string, field?: string): never {
  throwConvexError(422, message, { field });
}
