import 'server-only';
import type { EventMap } from './events';

import { after } from 'next/server';

import { LOG_ANALYTICS_TO_CONSOLE } from '@/constants/env';

import { getEnabledWriteKey } from './enabled';
import { logAnalytics } from './log';

const SEGMENT_TRACK_URL = 'https://api.segment.io/v1/track';

interface ServerTrackPayload {
  anonymousId: string;
  event: 'mcp_tool_called';
  properties: EventMap['mcp_tool_called'];
}

async function sendSegmentTrack(payload: ServerTrackPayload) {
  const writeKey = getEnabledWriteKey(process.env.SEGMENT_WRITE_KEY);

  if (!writeKey) {
    return;
  }

  const response = await fetch(SEGMENT_TRACK_URL, {
    body: JSON.stringify({
      anonymousId: payload.anonymousId,
      event: payload.event,
      properties: payload.properties,
      timestamp: new Date().toISOString(),
      type: 'track',
    }),
    headers: {
      Authorization: `Basic ${Buffer.from(`${writeKey}:`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    console.error('[analytics]: segment track failed', response.status);
  }
}

/**
 * Run analytics after the response. No-op without a write key or console logging.
 */
export function scheduleServerTrack(build: () => ServerTrackPayload) {
  if (!(
    getEnabledWriteKey(process.env.SEGMENT_WRITE_KEY) ||
    LOG_ANALYTICS_TO_CONSOLE
  )) {
    return;
  }

  const run = async () => {
    try {
      const payload = build();

      logAnalytics(payload.event, payload.properties);
      await sendSegmentTrack(payload);
    } catch (error: unknown) {
      console.error('[analytics]', error);
    }
  };

  try {
    after(run);
  } catch {
    void run();
  }
}
