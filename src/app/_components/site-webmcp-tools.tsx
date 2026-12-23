'use client';

import { useConvex } from 'convex/react';
import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';

import { revalidateUserLists } from '@/features/users/actions/revalidate-user-lists';
import { useCurrentUser } from '@/features/users/hooks/use-current-user';
import { WebMcpTools } from '@/features/webmcp/components/webmcp-tools';

function subscribeModelContext() {
  return () => {};
}

function getModelContext() {
  return document.modelContext ?? null;
}

function getServerModelContext() {
  return null;
}

function refreshLists() {
  const { pathname } = window.location;

  return revalidateUserLists({
    refreshPage:
      pathname.startsWith('/account/favorites') ||
      pathname.startsWith('/account/finished'),
  });
}

/** Wires the browser model context, Convex, the router, and auth into `WebMcpTools`. */
export function SiteWebMcpTools() {
  const convex = useConvex();
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();
  const modelContext = useSyncExternalStore(
    subscribeModelContext,
    getModelContext,
    getServerModelContext
  );

  return (
    <WebMcpTools
      modelContext={modelContext}
      mutate={convex.mutation.bind(convex)}
      navigate={(href) => {
        router.push(href);
      }}
      query={convex.query.bind(convex)}
      refreshLists={refreshLists}
      signedIn={!isLoading && user !== null}
    />
  );
}
