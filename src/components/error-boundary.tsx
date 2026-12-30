'use client';

import type { ErrorWithEventId } from '@/services/errors/types';
import type { ComponentType, ReactNode } from 'react';
import type { FallbackProps } from 'react-error-boundary';

import { createContext, createElement, use } from 'react';
import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';

import { ErrorFallback } from '@/components/error-fallback';
import { captureException } from '@/services/errors';

type FallbackComponent = ComponentType<FallbackProps & { eventId?: string }>;

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: FallbackComponent;
}

const FallbackContext = createContext<FallbackComponent>(ErrorFallback);
const wrappedThrown = new WeakMap<object, Error>();
const pendingPrimitives = new Map<unknown, ErrorWithEventId>();

function toError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (
    error !== null &&
    (typeof error === 'object' || typeof error === 'function')
  ) {
    const cached = wrappedThrown.get(error);
    if (cached) {
      return cached;
    }

    const wrapped = new Error(String(error));
    wrappedThrown.set(error, wrapped);
    return wrapped;
  }

  return new Error(String(error));
}

function getCapturedError(error: unknown): ErrorWithEventId {
  const pending = pendingPrimitives.get(error);
  if (pending) {
    return pending;
  }

  const err = toError(error) as ErrorWithEventId;

  if (!Object.hasOwn(err, '__sentryEventId')) {
    err.__sentryEventId = captureException(err);
  }

  if (
    !(error instanceof Error) &&
    (error === null || typeof error !== 'object')
  ) {
    pendingPrimitives.set(error, err);
  }

  return err;
}

function consumeCapturedError(error: unknown) {
  getCapturedError(error);
  pendingPrimitives.delete(error);
}

function BoundFallback({ error, resetErrorBoundary }: FallbackProps) {
  const Fallback = use(FallbackContext);
  const captured = getCapturedError(error);

  return createElement(Fallback, {
    error: captured,
    eventId: captured.__sentryEventId,
    resetErrorBoundary,
  });
}

export function ErrorBoundary({
  children,
  fallback = ErrorFallback,
}: ErrorBoundaryProps) {
  return (
    <FallbackContext value={fallback}>
      <ReactErrorBoundary
        FallbackComponent={BoundFallback}
        onError={consumeCapturedError}
      >
        {children}
      </ReactErrorBoundary>
    </FallbackContext>
  );
}
