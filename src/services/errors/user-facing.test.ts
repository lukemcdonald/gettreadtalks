import { ConvexError } from 'convex/values';

import { captureException } from './client';
import { formatErrorMessage } from './convex';
import {
  reportUnexpectedError,
  toUserErrorMessage,
  USER_ERROR_MESSAGE,
} from './user-facing';

vi.mock('./client', { spy: true });

describe('reportUnexpectedError', () => {
  it('leaves grouping to Sentry unless the caller sets a fingerprint', () => {
    const error = new Error('No fingerprint');

    reportUnexpectedError(error);

    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      error,
      expect.objectContaining({ fingerprint: undefined })
    );
  });

  it('reports each error once, and different errors under one fingerprint', () => {
    const first = new Error('First auth failure');
    const second = new Error('Second auth failure');

    for (const error of [first, second, first]) {
      reportUnexpectedError(error, { fingerprint: ['auth', 'unexpected'] });
    }

    expect(
      vi.mocked(captureException).mock.calls.map(([error]) => error)
    ).toEqual([first, second]);
  });
});

describe('toUserErrorMessage', () => {
  it('keeps safe auth copy and uses the fallback when empty', () => {
    expect(toUserErrorMessage('Invalid email or password', 'Fallback')).toBe(
      'Invalid email or password'
    );
    expect(toUserErrorMessage('Already taken', 'Fallback')).toBe(
      'Already taken'
    );
    expect(toUserErrorMessage('Resource not found', 'Fallback')).toBe(
      'Resource not found'
    );
    expect(toUserErrorMessage(undefined, 'Fallback')).toBe('Fallback');
  });

  it('replaces config leaks with the fallback', () => {
    expect(
      toUserErrorMessage(
        'Set NEXT_PUBLIC_TURNSTILE_SITE_KEY',
        'Try again later'
      )
    ).toBe('Try again later');
    expect(
      toUserErrorMessage('TURNSTILE_SECRET_KEY is not set', 'Try again later')
    ).toBe('Try again later');
    expect(
      toUserErrorMessage(
        'Missing required environment variables',
        'Try again later'
      )
    ).toBe('Try again later');
    expect(
      toUserErrorMessage('Error\n    at foo (bar.ts:1:1)', 'Try again later')
    ).toBe('Try again later');
    expect(
      toUserErrorMessage(
        'Verification is not configured. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY.',
        'Try again later'
      )
    ).toBe('Try again later');
  });
});

describe('formatErrorMessage', () => {
  it('keeps structured Convex user messages', () => {
    const error = new ConvexError({
      message: 'Already taken',
    });

    expect(formatErrorMessage(error)).toBe('Already taken');
  });

  it('hides raw Error messages and config leaks', () => {
    expect(formatErrorMessage(new Error('Something broke'))).toBe(
      USER_ERROR_MESSAGE
    );
    expect(formatErrorMessage(new Error('Set NEXT_PUBLIC_CONVEX_URL'))).toBe(
      USER_ERROR_MESSAGE
    );
    expect(
      formatErrorMessage(
        new ConvexError({
          message: 'NEXT_PUBLIC_CONVEX_URL is not set',
        })
      )
    ).toBe(USER_ERROR_MESSAGE);
  });
});
