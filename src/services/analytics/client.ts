'use client';

import type { Analytics } from '@segment/analytics-next';

import { isSegmentEnabled } from './enabled';
import { logAnalytics } from './log';
import { getPageContext, sanitizePageProperties } from './page-context';

const IDLE_LOAD_TIMEOUT_MS = 2000;

interface AnalyticsClientOptions {
  /** Returns the write key only when Segment is enabled. */
  getWriteKey: () => string | undefined;
  loadSegment: (writeKey: string) => Promise<Analytics>;
}

function getSegmentWriteKey() {
  const writeKey = process.env.NEXT_PUBLIC_SEGMENT_WRITE_KEY;

  return isSegmentEnabled(writeKey, process.env.NEXT_PUBLIC_SEGMENT_ENABLED)
    ? writeKey
    : undefined;
}

async function loadSegmentBrowser(writeKey: string) {
  const { AnalyticsBrowser } = await import('@segment/analytics-next');
  const [client] = await AnalyticsBrowser.load({ writeKey });

  return client;
}

function waitForIdle() {
  // oxlint-disable-next-line promise/avoid-new -- Promise.withResolvers is missing in older browsers and crawlers.
  return new Promise<null>((resolve) => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => resolve(null), {
        timeout: IDLE_LOAD_TIMEOUT_MS,
      });
    } else {
      setTimeout(() => resolve(null), IDLE_LOAD_TIMEOUT_MS);
    }
  });
}

async function resetUser(client: Analytics, nextUserId: string | null = null) {
  const previousId = client.user().id();

  if (previousId && previousId !== nextUserId) {
    logAnalytics('reset');
    await client.reset();
  }
}

export function createAnalyticsClient({
  getWriteKey,
  loadSegment,
}: AnalyticsClientOptions) {
  let clientPromise: Promise<Analytics | undefined> | undefined;
  let dispatchQueue: Promise<void> = Promise.resolve();
  let lastIdentifyKey: string | undefined;

  async function loadClient(writeKey: string) {
    try {
      const client = await loadSegment(writeKey);

      // Segment adds `context.page` from the live URL to every event, including
      // identify and track, so strip link secrets there too.
      await client.addSourceMiddleware(({ next, payload }) => {
        const { context } = payload.obj;

        if (context?.page) {
          context.page = sanitizePageProperties(context.page);
        }

        next(payload);
      });

      return client;
    } catch (error: unknown) {
      clientPromise = undefined;
      console.error('[analytics]: failed to load', error);
    }
  }

  function getClient() {
    const writeKey = getWriteKey();

    if (!writeKey) {
      return Promise.resolve();
    }

    if (!clientPromise) {
      clientPromise = waitForIdle().then(() => loadClient(writeKey));
    }

    return clientPromise;
  }

  function enqueue(task: () => Promise<void>) {
    const run = dispatchQueue.catch(() => {}).then(task);

    dispatchQueue = run.catch(() => {});

    return run;
  }

  async function dispatch(run: (client: Analytics) => unknown) {
    try {
      const client = await getClient();

      if (client) {
        await run(client);
      }
    } catch (error: unknown) {
      console.error('[analytics]', error);
    }
  }

  return {
    identify(
      userId: string,
      traits: {
        email?: string | null;
        name?: string | null;
        role?: string | null;
      }
    ) {
      const key = JSON.stringify({
        email: traits.email ?? '',
        name: traits.name ?? '',
        role: traits.role ?? '',
        userId,
      });

      return enqueue(() =>
        dispatch(async (client) => {
          if (lastIdentifyKey === key) {
            return;
          }

          await resetUser(client, userId);
          logAnalytics('identify', { userId });
          await client.identify(userId, traits);
          lastIdentifyKey = key;
        })
      );
    },
    loadAnalytics() {
      void getClient();
    },
    page() {
      const properties = getPageContext();

      logAnalytics('page', properties);

      return enqueue(() => dispatch((client) => client.page(properties)));
    },
    reset() {
      return enqueue(() =>
        dispatch(async (client) => {
          lastIdentifyKey = undefined;
          await resetUser(client);
        })
      );
    },
    trackEvent(event: string, properties?: Record<string, unknown>) {
      const sanitized = properties
        ? sanitizePageProperties(properties)
        : undefined;

      logAnalytics(event, sanitized);

      return enqueue(() =>
        dispatch((client) => client.track(event, sanitized))
      );
    },
  };
}

export const { identify, loadAnalytics, page, reset, trackEvent } =
  createAnalyticsClient({
    getWriteKey: getSegmentWriteKey,
    loadSegment: loadSegmentBrowser,
  });

export async function waitForAnalytics(event: Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // oxlint-disable-next-line promise/avoid-new -- Promise.withResolvers is missing in older browsers.
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 500);
  });

  try {
    await Promise.race([event, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
