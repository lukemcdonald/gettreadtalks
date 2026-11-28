import type { TalkFormat } from '@/convex/model/talks/validators';
import type { Speaker } from '@/features/speakers/types';
import type { Talk, TalkId } from '@/features/talks/types';
import type { TranscriptFetchCost } from '@/convex/model/talks/validators';

import { site } from '@/configs/site';
import { slugify } from '@/convex/lib/utils';
import { hasTalkTranscriptSource } from '@/convex/lib/videoUrl';
import { buildAbsoluteUrl, buildPathQuery } from '@/lib/entities/paths';
import {
  META_DESCRIPTION_MAX_LENGTH,
  formatMetaDescription,
} from '@/lib/metadata';

export function buildTalkPath(
  talk: Pick<Talk, 'slug'> & {
    speaker?: Pick<Speaker, 'slug'> | null;
  }
) {
  if (!talk.speaker?.slug) {
    return `/talks/${talk.slug}`;
  }

  return `/talks/${talk.speaker.slug}/${talk.slug}`;
}

export function buildTalkStudyPath(talkId: TalkId) {
  return `/talks/edit/${talkId}/study`;
}

export function buildTalkTranscriptPath(talkId: TalkId) {
  return `/talks/edit/${talkId}/transcript`;
}

export type EditTalkTab = 'content' | 'study' | 'transcript';

const createdTalkTranscriptFetchIds = new Set<string>();

export function buildTalkEditPath(
  talkId: TalkId,
  tab: EditTalkTab = 'content'
) {
  if (tab === 'study') {
    return buildTalkStudyPath(talkId);
  }

  if (tab === 'transcript') {
    return buildTalkTranscriptPath(talkId);
  }

  return `/talks/edit/${talkId}`;
}

export function getEditTalkTab(pathname: string): EditTalkTab {
  if (pathname.endsWith('/study')) {
    return 'study';
  }

  if (pathname.endsWith('/transcript')) {
    return 'transcript';
  }

  return 'content';
}

export function markCreatedTalkTranscriptFetch(talkId: TalkId) {
  createdTalkTranscriptFetchIds.add(talkId);
}

export function hasCreatedTalkTranscriptFetch(talkId: TalkId) {
  return createdTalkTranscriptFetchIds.has(talkId);
}

export function clearCreatedTalkTranscriptFetch(talkId: TalkId) {
  createdTalkTranscriptFetchIds.delete(talkId);
}

export { hasTalkTranscriptSource } from '@/convex/lib/videoUrl';

export function shouldAutoFetchTalkTranscript({
  autoFetch,
  fetch,
  hasTranscript,
  mediaUrl,
}: {
  autoFetch: boolean;
  fetch: { status?: string } | null | undefined;
  hasTranscript: boolean;
  mediaUrl: string;
}) {
  if (!autoFetch) {
    return false;
  }

  if (!hasTalkTranscriptSource(mediaUrl)) {
    return false;
  }

  if (hasTranscript) {
    return false;
  }

  if (fetch === undefined) {
    return false;
  }

  if (fetch) {
    return false;
  }

  return true;
}

function formatTranscriptRetryAfter(retryAfter: number) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    timeZoneName: 'short',
    year: 'numeric',
  }).format(new Date(retryAfter));
}

/** The transcripts service rejected the URL; retrying the same URL will not help. */
export function isTranscriptSourceUnsupported(
  fetch: { errorCode?: string; status?: string } | null
) {
  return fetch?.status === 'failed' && fetch.errorCode === 'UNSUPPORTED_URL';
}

export function isTranscriptFetchCoolingDown(
  fetch: { retryAfter?: number; status?: string } | null,
  now = Date.now()
) {
  return fetch?.status === 'failed' && (fetch.retryAfter ?? 0) > now;
}

export function isTranscriptFetchAwaitingConfirmation(
  fetch: { errorCode?: string; status?: string } | null
) {
  return fetch?.status === 'failed' && fetch.errorCode === 'NEEDS_CONFIRMATION';
}

function formatCredits(credits: number) {
  return `${credits} ${credits === 1 ? 'credit' : 'credits'}`;
}

export function formatTranscriptGenerateLabel(cost?: TranscriptFetchCost) {
  if (cost?.estimatedCredits === undefined) {
    return 'Generate';
  }

  return `Generate (about ${formatCredits(cost.estimatedCredits)})`;
}

function formatTranscriptFetchEstimate({
  durationSeconds,
  estimatedCredits,
}: TranscriptFetchCost) {
  const estimate =
    estimatedCredits === undefined
      ? 'cost unknown'
      : `about ${formatCredits(estimatedCredits)}`;

  if (durationSeconds === undefined) {
    return estimatedCredits === undefined
      ? 'Cost unknown.'
      : `About ${formatCredits(estimatedCredits)}.`;
  }

  // Rounded up, as generation is billed by the started minute.
  return `About ${Math.ceil(durationSeconds / 60)} minutes, ${estimate}.`;
}

/** The cost as the transcripts service last reported it; over budget leads with the shortfall. */
function formatTranscriptFetchCost(
  cost: TranscriptFetchCost,
  errorCode?: string
) {
  const { creditsLeft, estimatedCredits } = cost;
  const shortfall =
    errorCode === 'OVER_BUDGET' &&
    creditsLeft !== undefined &&
    estimatedCredits !== undefined
      ? `Short by ${formatCredits(estimatedCredits - creditsLeft)}.`
      : formatTranscriptFetchEstimate(cost);
  const left =
    creditsLeft === undefined
      ? 'Credits left unknown.'
      : `${formatCredits(creditsLeft)} left.`;

  return `${shortfall} ${left} Credits reset ${formatTranscriptRetryAfter(cost.creditsResetAt)}.`;
}

export function formatTranscriptFetchFailure(fetch: {
  cost?: TranscriptFetchCost;
  errorCode?: string;
  message?: string;
  retryAfter?: number;
}) {
  if (!fetch.message) {
    return null;
  }

  if (fetch.cost) {
    return `${fetch.message} ${formatTranscriptFetchCost(fetch.cost, fetch.errorCode)}`;
  }

  if (!fetch.retryAfter) {
    return fetch.message;
  }

  return `${fetch.message} Try again after ${formatTranscriptRetryAfter(fetch.retryAfter)}.`;
}

export function buildTalksPath(options?: { query?: { featured?: boolean } }) {
  return `/talks${buildPathQuery(options?.query)}`;
}

const META_TITLE_MAX_LENGTH = 60;
const PAGE_TITLE_MAX_LENGTH = META_TITLE_MAX_LENGTH - ` | ${site.name}`.length;

function trimAtWordBoundary(text: string, maxLength: number) {
  if (text.length <= maxLength) {
    return text;
  }

  const lastSpace = text.lastIndexOf(' ', maxLength);

  if (lastSpace <= 0) {
    return text.slice(0, maxLength);
  }

  return text.slice(0, lastSpace);
}

const TALK_FORMAT_LABELS = {
  debate: 'Debate',
  lecture: 'Lecture',
  'panel-discussion': 'Panel discussion',
  qa: 'Q&A',
  sermon: 'Sermon',
  'street-evangelism': 'Street evangelism',
  testimony: 'Testimony',
} as const satisfies Record<TalkFormat, string>;

export function formatTalkFormat(format: TalkFormat) {
  return TALK_FORMAT_LABELS[format];
}

export function formatTalkMetaTitle(title: string, speakerName?: string) {
  const withSpeaker = speakerName ? `${title} | ${speakerName}` : title;

  if (withSpeaker.length <= PAGE_TITLE_MAX_LENGTH) {
    return withSpeaker;
  }

  if (title.length <= PAGE_TITLE_MAX_LENGTH) {
    return title;
  }

  return trimAtWordBoundary(title, PAGE_TITLE_MAX_LENGTH);
}

export function formatTalkMetaDescription(
  summary: string | null,
  talk?: { speakerName?: string; title: string }
) {
  const text = summary?.trim();

  if (text) {
    const normalized = text.replaceAll(/\s+/gu, ' ');
    const sentence = normalized.match(/^[^.!?]+[.!?]/u)?.[0]?.trim();

    if (
      sentence &&
      sentence.length >= 70 &&
      sentence.length <= META_DESCRIPTION_MAX_LENGTH
    ) {
      return sentence;
    }

    return formatMetaDescription(normalized);
  }

  if (!talk) {
    return;
  }

  const byline = talk.speakerName ? ` by ${talk.speakerName}` : '';

  return formatMetaDescription(
    `${talk.title} is a Christ centered talk${byline}. ${site.description}`
  );
}

export function buildTalkListItemsJsonLd(
  talks: {
    speaker: { slug: string } | null;
    slug: string;
    title: string;
  }[]
) {
  return talks.map((talk, index) => {
    const url = talk.speaker
      ? buildAbsoluteUrl(buildTalkPath(talk))
      : undefined;

    return {
      '@type': 'ListItem' as const,
      ...(url && { item: url }),
      name: talk.title,
      position: index + 1,
      url,
    };
  });
}

const STUDY_TOP_HEADING_PATTERN = /^ {0,3}##[ \t]+(?<label>.+?)[ \t#]*$/gmu;
const MARKDOWN_LINK_PATTERN = /\[(?<text>[^\]]*)\]\([^)]*\)/gu;
const MARKDOWN_EMPHASIS_PATTERN = /[*_`~]/gu;

function toPlainHeadingText(markdown: string) {
  return markdown
    .replaceAll(MARKDOWN_LINK_PATTERN, '$<text>')
    .replaceAll(MARKDOWN_EMPHASIS_PATTERN, '');
}

/** Jump links for the study's `##` headings; ids match the anchors `TalkStudyContent` renders. */
export function getStudyJumpLinks(markdown: string | null | undefined) {
  return [...(markdown ?? '').matchAll(STUDY_TOP_HEADING_PATTERN)].map(
    (match) => {
      const label = toPlainHeadingText(match.groups?.label ?? '');

      return { href: `#${slugify(label)}`, label };
    }
  );
}
