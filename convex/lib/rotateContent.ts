interface RotateContentOptions {
  count?: number;
  /** Rotation bucket, usually `getTimeSeed(period)`. Callers pass it so queries never read the clock. */
  seed: number;
}

const LCG_INCREMENT = 1_013_904_223;
const LCG_MODULUS = 2 ** 32;
const LCG_MULTIPLIER = 1_664_525;
const MS_PER_HOUR = 1000 * 60 * 60;
const MS_PER_DAY = MS_PER_HOUR * 24;
const PERIOD_MS = { daily: MS_PER_DAY, hourly: MS_PER_HOUR };

export type RotationPeriod = keyof typeof PERIOD_MS;

export function getTimeSeed(period: RotationPeriod, now = Date.now()): number {
  return Math.floor(now / PERIOD_MS[period]);
}

export function secondsUntilNextRotation(
  period: RotationPeriod,
  now = Date.now()
): number {
  const interval = PERIOD_MS[period];
  const remainingMs = interval - (now % interval);

  return Math.max(1, Math.ceil(remainingMs / 1000));
}

function seededShuffle<T>(array: T[], seed: number): T[] {
  const shuffled = [...array];
  // Clients can send any number, so wrap it into range and turn NaN into 0.
  let currentSeed =
    ((Math.trunc(seed) % LCG_MODULUS) + LCG_MODULUS) % LCG_MODULUS || 0;

  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    currentSeed = (LCG_MULTIPLIER * currentSeed + LCG_INCREMENT) % LCG_MODULUS;
    const j = Math.floor((currentSeed / LCG_MODULUS) * (i + 1));
    const swap = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = swap;
  }

  return shuffled;
}

/**
 * Deterministically rotate content for a seed.
 * Same results for all users within the same rotation bucket.
 */
export function rotateContent<T>(
  items: T[],
  options: RotateContentOptions
): T[] {
  const { count = 1, seed } = options;

  if (items.length === 0 || count >= items.length) {
    return items.slice(0, count);
  }

  const shuffled = seededShuffle(items, seed);

  return shuffled.slice(0, count);
}
