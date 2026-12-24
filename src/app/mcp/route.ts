import { fetchQuery } from 'convex/nextjs';

import { api } from '@/convex/_generated/api';
import { loadClips } from '@/features/clips/queries/load-clips';
import { loadCollectionBySlug } from '@/features/collections/queries/load-collection-by-slug';
import { loadCollections } from '@/features/collections/queries/load-collections';
import { createAccountForwarder } from '@/features/mcp/account';
import { consumeMcpRateLimit } from '@/features/mcp/consume-rate-limit';
import {
  createMcpRateLimitedHandler,
  withMcpCors,
} from '@/features/mcp/rate-limit';
import { createTreadMcpHandler } from '@/features/mcp/tools';
import { loadSpeakers } from '@/features/speakers/queries/load-speakers';
import { loadTalkBySlug } from '@/features/talks/queries/load-talk-by-slug';
import { loadTalks } from '@/features/talks/queries/load-talks';
import { loadTopicsWithCounts } from '@/features/topics/queries/load-topics-with-counts';

export const maxDuration = 60;

const mcpHandler = createTreadMcpHandler({
  loadClipBySlug: (slug) => fetchQuery(api.clips.getClipBySlug, { slug }),
  loadClips,
  loadCollectionBySlug,
  loadCollections,
  loadSpeakers,
  loadTalkBySlug,
  loadTalks,
  loadTopicsWithCounts,
});

const handleMcpRequest = createMcpRateLimitedHandler(
  createAccountForwarder(mcpHandler),
  consumeMcpRateLimit
);

export function OPTIONS() {
  return withMcpCors(new Response(null, { status: 204 }));
}

export {
  handleMcpRequest as DELETE,
  handleMcpRequest as GET,
  handleMcpRequest as POST,
};
