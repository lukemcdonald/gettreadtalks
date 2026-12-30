import type { Doc } from '../_generated/dataModel';

type SpeakerNameFields = Pick<Doc<'speakers'>, 'firstName' | 'lastName'>;

const SPEAKER_HONORIFIC_PATTERN =
  /^(?:(?:pastor|rev|reverend|dr|bishop|elder|brother|sister|father) )+/u;

function normalizeSpeakerName(name: string) {
  return name
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}\s]/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim()
    .replace(SPEAKER_HONORIFIC_PATTERN, '');
}

/** Pairs a found name with the one speaker it names; several or none keep only the name. */
export function getSpeakerMatch<T extends SpeakerNameFields>(
  speakers: T[],
  name: string | undefined
): { name: string; speaker?: T } | null {
  const found = name?.trim();

  if (!found) {
    return null;
  }

  const normalized = normalizeSpeakerName(found);
  const matches = speakers.filter(
    (speaker) =>
      normalizeSpeakerName(`${speaker.firstName} ${speaker.lastName}`) ===
      normalized
  );

  return matches.length === 1
    ? { name: found, speaker: matches[0] }
    : { name: found };
}
