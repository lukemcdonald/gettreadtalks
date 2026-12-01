'use client';

import type { ErrorWithEventId } from '@/services/errors/types';
import type { FunctionReference } from 'convex/server';

import { useMutation as useConvexMutation } from 'convex/react';
import { useState } from 'react';

import { captureException } from '@/services/errors';
import { getSentryConfig } from '@/services/errors/convex';

function toError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  return new Error(typeof error === 'string' ? error : 'Unknown error');
}

interface UseMutationOptions {
  onError?: (error: Error) => void;
  onSuccess?: (data: unknown) => void;
}

/** Convex mutation with loading/error state and Sentry reporting. */
export function useMutation<Mutation extends FunctionReference<'mutation'>>(
  mutation: Mutation,
  { onError, onSuccess }: UseMutationOptions = {}
) {
  const convexMutation = useConvexMutation(mutation);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function mutateAsync(...args: Parameters<typeof convexMutation>) {
    setError(null);
    setIsLoading(true);

    try {
      const result = await convexMutation(...args);

      setIsLoading(false);
      onSuccess?.(result);

      return result;
    } catch (error_) {
      const errorObj = toError(error_);
      const sentryConfig = getSentryConfig(error_);

      setError(errorObj);
      setIsLoading(false);

      if (sentryConfig.shouldLog) {
        (errorObj as ErrorWithEventId).__sentryEventId = captureException(
          errorObj,
          {
            context: sentryConfig.context,
            fingerprint: sentryConfig.fingerprint,
            level: sentryConfig.level,
            tags: { ...sentryConfig.tags, errorType: 'mutation' },
          }
        );
      }

      onError?.(errorObj);

      throw errorObj;
    }
  }

  function mutate(...args: Parameters<typeof convexMutation>) {
    // Failure is already in state, reported, and passed to onError.
    mutateAsync(...args).catch(() => {});
  }

  return {
    error,
    isLoading,
    mutate,
    mutateAsync,
    reset: () => setError(null),
  };
}
