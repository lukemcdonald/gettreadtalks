// @vitest-environment happy-dom
import { captureException } from './client';
import { reportUnexpectedError } from './user-facing';

vi.mock('./client', { spy: true });

describe('reportUnexpectedError in the browser', () => {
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
