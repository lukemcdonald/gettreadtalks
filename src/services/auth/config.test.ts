import { describe, expect, it } from 'vitest';

import { USER_ERROR_MESSAGE } from '@/services/errors';

import { AUTH_ERRORS, formatAuthError } from './config';

describe('formatAuthError', () => {
  it('never shows the text of an unexpected failure', () => {
    const cause = new Error('Server Error: CONVEX_SITE_URL is not set');

    expect(formatAuthError({ cause, error: 'OTHER_ERROR' })).toBe(
      USER_ERROR_MESSAGE
    );
  });

  it('treats both bad link codes as one expired link message', () => {
    expect(formatAuthError({ error: 'INCORRECT_CODE' })).toBe(
      AUTH_ERRORS.INVALID_LINK
    );
    expect(formatAuthError({ error: 'INVALID_CHALLENGE' })).toBe(
      AUTH_ERRORS.INVALID_LINK
    );
  });
});
