import { isRefusedTokenError } from './utils';

describe('isRefusedTokenError', () => {
  it.each(['Unauthenticated', 'InvalidAuthHeader', 'NoAuthProvider'])(
    'reads %s as signed out',
    (code) => {
      const error = new Error(JSON.stringify({ code, message: 'x' }));

      expect(isRefusedTokenError(error)).toBe(true);
    }
  );

  it('does not read an outage as signed out', () => {
    expect(isRefusedTokenError(new Error('fetch failed'))).toBe(false);
  });
});
