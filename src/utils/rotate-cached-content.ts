'use cache';

import type { RotationPeriod } from '@/convex/lib/rotateContent';

import { cacheLife } from 'next/cache';

import {
  getTimeSeed,
  rotateContent,
  secondsUntilNextRotation,
} from '@/convex/lib/rotateContent';

/** Picks one item by time-seeded rotation, cached until the next period boundary. */
export async function rotateCachedContent<T>(
  items: T[],
  period: RotationPeriod = 'daily'
) {
  const expire = Math.max(2, secondsUntilNextRotation(period));

  cacheLife({
    expire,
    revalidate: expire - 1,
    stale: expire,
  });

  const [item] = await rotateForBucket(items, getTimeSeed(period));
  return item;
}

async function rotateForBucket<T>(items: T[], bucket: number) {
  'use cache';

  cacheLife('days');

  return await Promise.resolve(rotateContent(items, { seed: bucket }));
}
