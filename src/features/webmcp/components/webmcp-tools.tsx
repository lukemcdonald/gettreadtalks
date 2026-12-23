'use client';

import type { ConvexReactClient } from 'convex/react';
import type { WebMCP } from 'webmcp-types';

import { useEffect } from 'react';

import { reportUnexpectedError } from '@/services/errors';

export interface WebMcpToolsProps {
  modelContext: Pick<WebMCP.ModelContext, 'registerTool'> | null;
  mutate: ConvexReactClient['mutation'];
  navigate: (href: string) => void;
  query: ConvexReactClient['query'];
  refreshLists: () => Promise<void>;
  signedIn: boolean;
}

function loadWebMcpTools() {
  return import('@/features/webmcp/tools');
}

async function runRegistration(
  register: (
    tools: Awaited<ReturnType<typeof loadWebMcpTools>>
  ) => Promise<void>,
  signal: AbortSignal
) {
  try {
    const tools = await loadWebMcpTools();

    if (signal.aborted) {
      return;
    }

    await register(tools);
  } catch (error) {
    if (!signal.aborted) {
      reportUnexpectedError(error, { tags: { feature: 'webmcp' } });
    }
  }
}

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
      (tools) =>
        tools.registerWebMcpTools({
          document: { modelContext },
          navigate,
          origin: window.location.origin,
          searchTalks: tools.createSearchTalks(query),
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
      (tools) =>
        tools.registerSignedInWebMcpTools({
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
