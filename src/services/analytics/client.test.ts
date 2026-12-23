import type { Analytics } from '@segment/analytics-next';

import { afterEach, beforeEach, describe, expect, it, vi } from '@/test';

import { createAnalyticsClient, waitForAnalytics } from './client';

const IDLE_TIMEOUT_MS = 2000;
const WRITE_KEY = 'test-write-key';

type Middleware = Parameters<Analytics['addSourceMiddleware']>[0];

function createSegmentRecorder() {
  const loads: string[] = [];
  const middlewares: Middleware[] = [];
  const tracks: [string, unknown][] = [];
  const segment = {
    addSourceMiddleware(middleware: Middleware) {
      middlewares.push(middleware);

      return Promise.resolve(segment);
    },
    identify: () => Promise.resolve(),
    page: () => Promise.resolve(),
    reset: () => Promise.resolve(),
    track(event: string, properties?: unknown) {
      tracks.push([event, properties]);

      return Promise.resolve();
    },
    user: () => ({ id: () => null }),
  } as unknown as Analytics;

  function loadSegment(writeKey: string) {
    loads.push(writeKey);

    return Promise.resolve(segment);
  }

  return { loads, loadSegment, middlewares, tracks };
}

describe('analytics client', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does nothing and never loads Segment without a write key', async () => {
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      getWriteKey: () => {},
      loadSegment: recorder.loadSegment,
    });

    analytics.loadAnalytics();
    const tracked = analytics.trackEvent('talk_played', { talk_slug: 'a' });
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);
    await tracked;

    expect(recorder.loads).toEqual([]);
    expect(recorder.tracks).toEqual([]);
  });

  it('does not load Segment when the kill switch is off', async () => {
    vi.stubEnv('NEXT_PUBLIC_SEGMENT_ENABLED', 'false');
    vi.stubEnv('NEXT_PUBLIC_SEGMENT_WRITE_KEY', WRITE_KEY);
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      loadSegment: recorder.loadSegment,
    });

    const tracked = analytics.trackEvent('talk_played', { talk_slug: 'a' });
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);
    await tracked;

    expect(recorder.loads).toEqual([]);
    expect(recorder.tracks).toEqual([]);
  });

  it('does not load Segment until the browser is idle', async () => {
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      getWriteKey: () => WRITE_KEY,
      loadSegment: recorder.loadSegment,
    });

    analytics.loadAnalytics();

    expect(recorder.loads).toEqual([]);

    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);

    expect(recorder.loads).toEqual([WRITE_KEY]);
  });

  it('queues track calls and flushes them in order after one load', async () => {
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      getWriteKey: () => WRITE_KEY,
      loadSegment: recorder.loadSegment,
    });

    analytics.loadAnalytics();
    const first = analytics.trackEvent('talk_played', {
      media_type: 'audio',
      talk_id: 'talks:romans-8',
      talk_slug: 'romans-8',
    });
    const second = analytics.trackEvent('talk_paused', {
      progress_pct: 40,
      talk_id: 'talks:romans-8',
      talk_slug: 'romans-8',
    });

    expect(recorder.tracks).toEqual([]);

    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);
    await Promise.all([first, second]);

    expect(recorder.loads).toEqual([WRITE_KEY]);
    expect(recorder.tracks).toEqual([
      [
        'talk_played',
        {
          media_type: 'audio',
          talk_id: 'talks:romans-8',
          talk_slug: 'romans-8',
        },
      ],
      [
        'talk_paused',
        { progress_pct: 40, talk_id: 'talks:romans-8', talk_slug: 'romans-8' },
      ],
    ]);
  });

  it('strips emailed link codes from the page context on every event', async () => {
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      getWriteKey: () => WRITE_KEY,
      loadSegment: recorder.loadSegment,
    });

    analytics.loadAnalytics();
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);

    const [middleware] = recorder.middlewares;
    const forwarded: unknown[] = [];
    const payload = {
      obj: {
        context: {
          page: {
            search: '?code=secret-code',
            url: 'https://example.test/reset-password?code=secret-code',
          },
        },
      },
    };

    middleware?.({
      next: (value: unknown) => forwarded.push(value),
      payload,
    } as unknown as Parameters<Middleware>[0]);

    expect(forwarded).toEqual([payload]);
    expect(JSON.stringify(payload)).not.toContain('secret-code');
  });

  it('loads and settles in browsers without Promise.withResolvers', async () => {
    const recorder = createSegmentRecorder();
    const analytics = createAnalyticsClient({
      getWriteKey: () => WRITE_KEY,
      loadSegment: recorder.loadSegment,
    });
    const { withResolvers } = Promise;
    Reflect.deleteProperty(Promise, 'withResolvers');

    try {
      analytics.loadAnalytics();
      const settled = waitForAnalytics(Promise.race([]));

      await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS);
      await settled;

      expect(recorder.loads).toEqual([WRITE_KEY]);
    } finally {
      Promise.withResolvers = withResolvers;
    }
  });
});
