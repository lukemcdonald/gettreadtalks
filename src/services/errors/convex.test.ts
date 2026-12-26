import { ConvexError } from 'convex/values';

import { getSentryConfig } from './convex';

describe('getSentryConfig', () => {
  it.each([
    [
      'an uncaught server error',
      new Error('[CONVEX M(users:favoriteTalk)] Server Error'),
      true,
    ],
    ['a network failure', new TypeError('Failed to fetch'), true],
    [
      'a ConvexError with string data',
      new ConvexError('Talk not found'),
      false,
    ],
    [
      'a ConvexError without a status',
      new ConvexError({ message: 'Nope' }),
      false,
    ],
    [
      'an expected ConvexError status',
      new ConvexError({ statusCode: 404 }),
      false,
    ],
    [
      'an unexpected ConvexError status',
      new ConvexError({ statusCode: 500 }),
      true,
    ],
  ])('reports %s: %s', (_label, error, expected) => {
    expect(getSentryConfig(error).shouldLog).toBe(expected);
  });
});
