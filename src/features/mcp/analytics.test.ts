import { http, HttpResponse, server } from '@/test';

import { withToolTracking } from './analytics';

const SEGMENT_TRACK_URL = 'https://api.segment.io/v1/track';

/** Resolves with the request bodies once Segment has received `count` tracks. */
function receiveSegmentTracks(count: number) {
  const { promise, resolve } = Promise.withResolvers<unknown[]>();
  const bodies: Promise<unknown>[] = [];

  server.use(
    http.post(SEGMENT_TRACK_URL, ({ request }) => {
      bodies.push(request.clone().json());

      if (bodies.length === count) {
        resolve(Promise.all(bodies));
      }

      return HttpResponse.json({});
    })
  );

  return promise;
}

function enableSegment() {
  vi.stubEnv('NEXT_PUBLIC_SEGMENT_ENABLED', 'true');
  vi.stubEnv('SEGMENT_WRITE_KEY', 'test-server-write-key');
}

describe('withToolTracking', () => {
  it('sends one Segment track per call for success, tool error, and throw', async () => {
    enableSegment();
    const tracks = receiveSegmentTracks(4);

    await withToolTracking('search_talks', (_args?: object) => ({
      isError: false,
    }))({});
    await withToolTracking('get_talk', (_args?: object) => ({
      isError: true,
    }))({});
    const failed = await withToolTracking('get_clip', (_args?: object) => {
      throw new Error('backend down');
    })({});
    // A duplicate track from the calls above would arrive before this one.
    await withToolTracking('list_topics', (_args?: object) => ({
      isError: false,
    }))({});

    const [success, toolError, thrown, last] = await tracks;

    expect(failed).toMatchObject({ isError: true });
    expect(JSON.stringify(failed)).not.toContain('backend down');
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
    expect(last).toMatchObject({ properties: { tool_name: 'list_topics' } });
  });

  it('sends nothing for calls made while Segment is disabled', async () => {
    const tracks = receiveSegmentTracks(1);

    await withToolTracking('search_talks', (_args?: object) => ({
      isError: false,
    }))({});
    // A request from the disabled call would start before this one.
    enableSegment();
    await withToolTracking('get_talk', (_args?: object) => ({
      isError: false,
    }))({});

    const [first] = await tracks;

    expect(first).toMatchObject({ properties: { tool_name: 'get_talk' } });
  });
});
