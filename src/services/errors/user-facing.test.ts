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
      expect.not.objectContaining({ fingerprint: expect.anything() })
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
  it('keeps a safe message', () => {
    expect(toUserErrorMessage('Already taken')).toBe('Already taken');
  });

  it.each([
    'Error\n    at foo (bar.ts:1:1)',
    'Missing required environment variables',
    'The site URL is not set',
    'Verification is not configured',
    'Set NEXT_PUBLIC_SITE',
    'Check TURNSTILE_SECRET_KEY',
    'Cannot read process.env',
  ])('hides the config leak in %j', (message) => {
    expect(toUserErrorMessage(message)).toBe(USER_ERROR_MESSAGE);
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
