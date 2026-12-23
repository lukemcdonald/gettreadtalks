import type { ConvexReactClient } from 'convex/react';
import type { ReactNode } from 'react';

import { ConvexProvider } from 'convex/react';
import { ConvexError } from 'convex/values';
import { vi } from 'vitest';

import { api } from '@/convex/_generated/api';
import { captureException, reportUnexpectedError } from '@/services/errors';
import { act, describe, expect, it, renderHook, waitFor } from '@/test';

import { useMutation } from './use-mutation';

vi.mock('@/services/errors', { spy: true });

const failure = new ConvexError({
  errorCode: 'UNKNOWN_ERROR',
  message: 'Server exploded',
  statusCode: 500,
});

const failingClient = {
  mutation: () => Promise.reject(failure),
} as unknown as ConvexReactClient;

function wrapper({ children }: { children: ReactNode }) {
  return <ConvexProvider client={failingClient}>{children}</ConvexProvider>;
}

describe('useMutation', () => {
  it('mutate stores the error, calls onError once, and reports it once', async () => {
    const onError = vi.fn();
    const { result } = renderHook(
      () => useMutation(api.users.favoriteTalk, { onError }),
      { wrapper }
    );

    act(() => {
      result.current.mutate({ talkId: 'talks:1' as never });
    });

    await waitFor(() => {
      expect(result.current.error).toBe(failure);
    });
    expect(result.current.isLoading).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(
      failure,
      expect.objectContaining({
        tags: expect.objectContaining({ errorType: 'mutation' }),
      })
    );
  });

  it('mutate reports an error thrown by onError instead of leaving it unhandled', async () => {
    const thrown = new Error('onError broke');
    const { result } = renderHook(
      () =>
        useMutation(api.users.favoriteTalk, {
          onError: () => {
            throw thrown;
          },
        }),
      { wrapper }
    );

    act(() => {
      result.current.mutate({ talkId: 'talks:1' as never });
    });

    await waitFor(() => {
      expect(reportUnexpectedError).toHaveBeenCalledWith(thrown);
    });
  });

  it('mutateAsync rejects with the error', async () => {
    const { result } = renderHook(() => useMutation(api.users.favoriteTalk), {
      wrapper,
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ talkId: 'talks:1' as never })
      ).rejects.toBe(failure);
    });
    expect(result.current.error).toBe(failure);
    expect(captureException).toHaveBeenCalledTimes(1);
  });
});
