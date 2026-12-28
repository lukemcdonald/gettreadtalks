/** The key when Segment is on for this environment, otherwise undefined. */
export function getEnabledWriteKey(writeKey?: string) {
  return process.env.NEXT_PUBLIC_SEGMENT_ENABLED === 'true' && writeKey
    ? writeKey
    : undefined;
}
