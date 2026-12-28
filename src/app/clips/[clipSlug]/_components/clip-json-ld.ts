import { buildMediaJsonLd } from '@/components/media-embed/utils';
import { getSiteLanguage, site } from '@/configs/site';
import { buildClipPath } from '@/features/clips/utils';
import { buildSpeakerCreatorJsonLd } from '@/features/speakers/json-ld';
import { getSpeakerName } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';
import { getOrganizationJsonLd } from '@/lib/json-ld';

interface JsonLdSpeaker {
  firstName: string;
  lastName: string;
  slug: string;
}

interface ClipJsonLdInput {
  clip: {
    description?: string;
    mediaUrl?: string;
    publishedAt?: number;
    slug: string;
    title: string;
  };
  speaker: JsonLdSpeaker | null;
  talk: { slug: string; speaker: JsonLdSpeaker | null; title: string } | null;
}

function getClipDescription(
  clip: ClipJsonLdInput['clip'],
  speakerName: string
) {
  const description = clip.description?.trim();

  if (description) {
    return description;
  }

  const byline = speakerName ? ` from ${speakerName}` : '';

  return `${clip.title}${byline}. ${site.description}`;
}

export function buildClipJsonLd({ clip, speaker, talk }: ClipJsonLdInput) {
  const speakerName = getSpeakerName(speaker);
  const clipUrl = buildAbsoluteUrl(buildClipPath(clip));

  return {
    '@context': 'https://schema.org',
    ...(buildMediaJsonLd(clip.mediaUrl, {
      thumbnailUrl: `${clipUrl}/opengraph-image`,
    }) ?? { '@type': 'CreativeWork' as const }),
    ...(speaker && { creator: buildSpeakerCreatorJsonLd(speaker) }),
    description: getClipDescription(clip, speakerName),
    inLanguage: getSiteLanguage(),
    ...(talk?.speaker && {
      isPartOf: {
        '@type': 'CreativeWork',
        name: talk.title,
        url: buildAbsoluteUrl(buildTalkPath(talk)),
      },
    }),
    name: clip.title,
    publisher: getOrganizationJsonLd(),
    ...(clip.publishedAt && {
      uploadDate: new Date(clip.publishedAt).toISOString(),
    }),
    url: clipUrl,
  };
}
