import type {
  CompleteChangeEmailState,
  CompletePasswordRecoveryResult,
  CompletePasswordRecoveryState,
  CompleteSignUpState,
  SignInResult,
  SignUpResult,
  StartChangeEmailResult,
  StartPasswordRecoveryResult,
} from '@convex-dev/auth/methods/email-password/react';
import type { ChangePasswordResult } from '@convex-dev/auth/methods/email-password/server';

import { reportUnexpectedError, USER_ERROR_MESSAGE } from '@/services/errors';

export const AUTH_ERRORS = {
  EMAIL_NOT_FOUND: 'No account uses that email.',
  EMAIL_TAKEN: 'An account already uses that email. Try signing in instead.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  INVALID_LINK:
    'This link is invalid or has expired. Please request a new one.',
  MISSING_SECRET:
    'Open this link in the same browser you used to request it, or request a new one here.',
  NOT_LOGGED_IN: 'Your session has ended. Sign in and try again.',
  PASSWORD_HAS_SURROUNDING_WHITESPACE:
    'Your password cannot start or end with a space.',
  PASSWORD_TOO_COMMON:
    'That password is too common. Please choose a different one.',
  PASSWORD_TOO_LONG: 'Your password must be 100 characters or fewer.',
  PASSWORD_TOO_SHORT: 'Your password must be at least 10 characters long.',
  RATE_LIMITED: 'Too many attempts. Please wait a minute and try again.',
  USER_NOT_FOUND:
    'Invalid email or password. If you just signed up, confirm your email first.',
  WRONG_USER:
    'This link belongs to a different account. Sign in to that account and open it again.',
} as const;

type ErrorOf<T> = T extends { userError: infer UserError } ? UserError : never;

export type AuthUserError =
  | ErrorOf<ChangePasswordResult>
  | ErrorOf<CompleteChangeEmailState>
  | ErrorOf<CompletePasswordRecoveryResult>
  | ErrorOf<CompletePasswordRecoveryState>
  | ErrorOf<CompleteSignUpState>
  | ErrorOf<SignInResult>
  | ErrorOf<SignUpResult>
  | ErrorOf<StartChangeEmailResult>
  | ErrorOf<StartPasswordRecoveryResult>;

/** A plain message for a Convex Auth user error. Unexpected failures are reported. */
export function formatAuthError(userError: AuthUserError): string {
  switch (userError.error) {
    case 'EMAIL_NOT_FOUND':
    case 'EMAIL_TAKEN':
    case 'INVALID_CREDENTIALS':
    case 'INVALID_EMAIL':
    case 'MISSING_SECRET':
    case 'NOT_LOGGED_IN':
    case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
    case 'PASSWORD_TOO_COMMON':
    case 'PASSWORD_TOO_LONG':
    case 'PASSWORD_TOO_SHORT':
    case 'RATE_LIMITED':
    case 'USER_NOT_FOUND':
    case 'WRONG_USER': {
      return AUTH_ERRORS[userError.error];
    }
    case 'INCORRECT_CODE':
    case 'INVALID_CHALLENGE': {
      return AUTH_ERRORS.INVALID_LINK;
    }
    case 'OTHER_ERROR': {
      reportUnexpectedError(userError.cause, {
        // Sentry fills in its own grouping, so different failures stay apart.
        fingerprint: ['auth', 'unexpected', '{{ default }}'],
      });
      return USER_ERROR_MESSAGE;
    }
    default: {
      userError satisfies never;
      return USER_ERROR_MESSAGE;
    }
  }
}
