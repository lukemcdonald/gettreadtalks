import { getEnabledWriteKey } from './enabled';

describe('getEnabledWriteKey', () => {
  it.each([undefined, 'false'])('stays off when the flag is %s', (flag) => {
    vi.stubEnv('NEXT_PUBLIC_SEGMENT_ENABLED', flag);

    expect(getEnabledWriteKey('write-key')).toBeUndefined();
  });

  it('returns only a set key when the flag is true', () => {
    vi.stubEnv('NEXT_PUBLIC_SEGMENT_ENABLED', 'true');

    expect(getEnabledWriteKey()).toBeUndefined();
    expect(getEnabledWriteKey('')).toBeUndefined();
    expect(getEnabledWriteKey('write-key')).toBe('write-key');
  });
});
