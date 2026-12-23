import { http, HttpResponse } from 'msw';

import { afterEach, describe, expect, it, vi } from '@/test';
import { server } from '@/test/msw';

import { withToolTracking } from './analytics';

const SEGMENT_TRACK_URL = 'https://api.segment.io/v1/track';

function recordSegmentTracks() {
  const bodies: Promise<unknown>[] = [];

  server.use(http.post(SEGMENT_TRACK_URL, () => HttpResponse.json({})));
  server.events.on('request:start', ({ request }) => {
    if (request.url === SEGMENT_TRACK_URL) {
      bodies.push(request.clone().json());
    }
  });

  return bodies;
}

function enableSegment() {
  vi.stubEnv('NEXT_PUBLIC_SEGMENT_ENABLED', 'true');
  vi.stubEnv('SEGMENT_WRITE_KEY', 'test-server-write-key');
}

afterEach(() => {
  server.events.removeAllListeners();
});

describe('withToolTracking', () => {
  it('sends one Segment track per call for success, tool error, and throw', async () => {
    enableSegment();
    const bodies = recordSegmentTracks();

    await withToolTracking('search_talks', (_args?: object) => ({
      isError: false,
    }))({});
    await withToolTracking('get_talk', (_args?: object) => ({
      isError: true,
    }))({});
    await expect(
      withToolTracking('get_clip', (_args?: object) => {
        throw new Error('backend down');
      })({})
    ).rejects.toThrow('backend down');

    await vi.waitFor(() => expect(bodies).toHaveLength(3));

    const [success, toolError, thrown] = await Promise.all(bodies);

    expect(success).toMatchObject({
      event: 'mcp_tool_called',
      properties: { success: true, tool_name: 'search_talks' },
      type: 'track',
    });
    expect(success).not.toHaveProperty('properties.error');
    expect(toolError).toMatchObject({
      event: 'mcp_tool_called',
      properties: {
        error: 'TOOL_ERROR',
        success: false,
        tool_name: 'get_talk',
      },
    });
    expect(thrown).toMatchObject({
      event: 'mcp_tool_called',
      properties: { error: 'EXCEPTION', success: false, tool_name: 'get_clip' },
    });
  });

  it('sends nothing for calls made while Segment is disabled', async () => {
    const bodies = recordSegmentTracks();

    await withToolTracking('search_talks', (_args?: object) => ({
      isError: false,
    }))({});
    // A request from the disabled call would start before this one.
    enableSegment();
    await withToolTracking('get_talk', (_args?: object) => ({
      isError: false,
    }))({});

    await vi.waitFor(() => expect(bodies).toHaveLength(1));

    await expect(bodies[0]).resolves.toMatchObject({
      properties: { tool_name: 'get_talk' },
    });
  });
});
