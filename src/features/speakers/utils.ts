import type { Speaker } from '@/features/speakers/types';

import { buildPathQuery } from '@/lib/entities/paths';

type SpeakerNameFields = Pick<Speaker, 'firstName' | 'lastName'>;

export function getSpeakerName(speaker?: SpeakerNameFields | null): string {
  return speaker ? `${speaker.firstName} ${speaker.lastName}` : '';
}

export function getSpeakerInitials(speaker?: SpeakerNameFields | null): string {
  return speaker
    ? `${speaker.firstName.charAt(0)}${speaker.lastName.charAt(0)}`
    : '';
}

export function buildSpeakerPath(speaker: Pick<Speaker, 'slug'>) {
  return `/speakers/${speaker.slug}`;
}

export function buildSpeakersPath(options?: { query?: { sort?: string } }) {
  return `/speakers${buildPathQuery(options?.query)}`;
}

export function sortSpeakersByName<T extends SpeakerNameFields>(speakers: T[]) {
  return speakers.toSorted((a, b) =>
    getSpeakerName(a).localeCompare(getSpeakerName(b))
  );
}

function buildSpeakerGroup(letter: string, speakers: Speaker[]) {
  const items = speakers.toSorted((a, b) =>
    a.lastName.localeCompare(b.lastName)
  );
  const [first] = items;
  const last = items.at(-1);
  const range = first && last ? `${first.lastName}—${last.lastName}` : letter;

  return { items, letter, range };
}

export function groupSpeakersByLastName(speakers: Speaker[]) {
  const grouped = new Map<string, Speaker[]>();

  for (const speaker of speakers) {
    const firstLetter = speaker.lastName[0]?.toUpperCase() || 'Other';
    const items = grouped.get(firstLetter);

    if (items) {
      items.push(speaker);
    } else {
      grouped.set(firstLetter, [speaker]);
    }
  }

  return [...grouped.entries()]
    .map(([letter, items]) => buildSpeakerGroup(letter, items))
    .toSorted((a, b) => a.letter.localeCompare(b.letter));
}

export function groupSpeakersByFeatured(speakers: Speaker[]) {
  const featured = speakers.filter((speaker) => speaker.featured);
  const others = speakers.filter((speaker) => !speaker.featured);

  return [
    ...(featured.length > 0 ? [buildSpeakerGroup('Featured', featured)] : []),
    ...groupSpeakersByLastName(others),
  ];
}
