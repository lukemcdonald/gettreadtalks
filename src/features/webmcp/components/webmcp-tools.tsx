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

type Register = (
  tools: Awaited<ReturnType<typeof loadWebMcpTools>>,
  signal: AbortSignal
) => Promise<void>;

/** Starts a registration and returns the effect cleanup that undoes it. */
function startRegistration(register: Register) {
  const controller = new AbortController();

  void runRegistration(register, controller.signal);

  return () => {
    controller.abort();
  };
}

async function runRegistration(register: Register, signal: AbortSignal) {
  try {
    const tools = await loadWebMcpTools();

    if (signal.aborted) {
      return;
    }

    await register(tools, signal);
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

    return startRegistration((tools, signal) =>
      tools.registerWebMcpTools({
        modelContext,
        navigate,
        origin: window.location.origin,
        query,
        signal,
      })
    );
  }, [modelContext, navigate, query]);

  useEffect(() => {
    if (!(signedIn && modelContext)) {
      return;
    }

    return startRegistration((tools, signal) =>
      tools.registerSignedInWebMcpTools({
        modelContext,
        mutate,
        origin: window.location.origin,
        query,
        refreshLists,
        signal,
      })
    );
  }, [modelContext, mutate, query, refreshLists, signedIn]);

  return null;
}
