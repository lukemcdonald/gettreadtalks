import { buildMediaJsonLd } from '@/components/media-embed/utils';
import { getSiteLanguage, site } from '@/configs/site';
import { buildSpeakerCreatorJsonLd } from '@/features/speakers/json-ld';
import { getSpeakerName } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';
import { getOrganizationJsonLd } from '@/lib/json-ld';

interface TalkJsonLdSpeaker {
  firstName: string;
  lastName: string;
  slug?: string;
}

interface TalkJsonLdInput {
  speaker: TalkJsonLdSpeaker | null;
  speakerSlug: string;
  summary?: string | null;
  talk: {
    mediaUrl?: string;
    publishedAt?: number;
    title: string;
  };
  talkSlug: string;
}

function getTalkDescription(
  summary: string | null | undefined,
  title: string,
  speakerName: string
) {
  const published = summary?.trim();

  if (published) {
    return published;
  }

  const byline = speakerName ? ` by ${speakerName}` : '';

  return `${title}${byline}. ${site.description}`;
}

export function buildTalkJsonLd({
  speaker,
  speakerSlug,
  summary,
  talk,
  talkSlug,
}: TalkJsonLdInput) {
  const speakerName = getSpeakerName(speaker);
  const talkUrl = buildAbsoluteUrl(
    buildTalkPath({ speaker: { slug: speakerSlug }, slug: talkSlug })
  );

  return {
    '@context': 'https://schema.org',
    ...(buildMediaJsonLd(talk.mediaUrl, {
      thumbnailUrl: `${talkUrl}/opengraph-image`,
    }) ?? { '@type': 'CreativeWork' as const }),
    ...(speaker && {
      creator: buildSpeakerCreatorJsonLd({ ...speaker, slug: speakerSlug }),
    }),
    description: getTalkDescription(summary, talk.title, speakerName),
    inLanguage: getSiteLanguage(),
    name: talk.title,
    publisher: getOrganizationJsonLd(),
    ...(talk.publishedAt && {
      uploadDate: new Date(talk.publishedAt).toISOString(),
    }),
    url: talkUrl,
  };
}
