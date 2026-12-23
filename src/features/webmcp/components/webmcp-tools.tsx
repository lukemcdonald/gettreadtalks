'use client';

import type { ConvexReactClient } from 'convex/react';
import type { WebMCP } from 'webmcp-types';

import { useEffect } from 'react';

import {
  createSearchTalks,
  registerSignedInWebMcpTools,
  registerWebMcpTools,
} from '@/features/webmcp/tools';
import { reportUnexpectedError } from '@/services/errors';

export interface WebMcpToolsProps {
  modelContext: Pick<WebMCP.ModelContext, 'registerTool'> | null;
  mutate: ConvexReactClient['mutation'];
  navigate: (href: string) => void;
  query: ConvexReactClient['query'];
  refreshLists: () => Promise<void>;
  signedIn: boolean;
}

/** Reports a failed registration unless the effect was already torn down. */
async function runRegistration(
  register: () => Promise<void>,
  signal: AbortSignal
) {
  try {
    await register();
  } catch (error) {
    if (!signal.aborted) {
      reportUnexpectedError(error, { tags: { feature: 'webmcp' } });
    }
  }
}

/** Registers the WebMCP tools on `modelContext`; signed-in tools follow `signedIn`. */
export function WebMcpTools({
  modelContext,
  mutate,
  navigate,
  query,
  refreshLists,
  signedIn,
}: WebMcpToolsProps) {
  useEffect(() => {
    if (!modelContext) {
      return;
    }

    const controller = new AbortController();

    void runRegistration(
      () =>
        registerWebMcpTools({
          document: { modelContext },
          navigate,
          origin: window.location.origin,
          searchTalks: createSearchTalks(query),
          signal: controller.signal,
        }),
      controller.signal
    );

    return () => {
      controller.abort();
    };
  }, [modelContext, navigate, query]);

  useEffect(() => {
    if (!(signedIn && modelContext)) {
      return;
    }

    const controller = new AbortController();

    void runRegistration(
      () =>
        registerSignedInWebMcpTools({
          document: { modelContext },
          mutate,
          origin: window.location.origin,
          query,
          refreshLists,
          signal: controller.signal,
        }),
      controller.signal
    );

    return () => {
      controller.abort();
    };
  }, [modelContext, mutate, query, refreshLists, signedIn]);

  return null;
}
