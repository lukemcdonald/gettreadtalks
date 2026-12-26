import 'server-only';
import type { ZodError } from 'zod';

import { ErrorCodes } from '@/services/errors/constants';
import {
  formatErrorMessage,
  getConvexErrorData,
  isConvexError,
} from '@/services/errors/convex';

export function toZodFormErrors(zodError: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const err of zodError.issues) {
    const field = err.path[0] as string;
    if (field) {
      errors[field] = err.message;
    }
  }
  return errors;
}

export function toConvexFormErrors(error: unknown): Record<string, string> {
  const errorMessage = formatErrorMessage(error);

  if (isConvexError(error)) {
    const errorData = getConvexErrorData(error);

    if (errorData.field && typeof errorData.field === 'string') {
      return { [errorData.field]: errorMessage };
    }

    if (errorData.errorCode === ErrorCodes.DUPLICATE_SLUG) {
      // Duplicate slug errors typically relate to title field
      return { title: errorMessage };
    }
  }

  return { _form: errorMessage };
}
