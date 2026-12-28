import type { MetadataRoute } from 'next';

import { fetchQuery } from 'convex/nextjs';

import { site } from '@/configs/site';
import { api } from '@/convex/_generated/api';
import { buildClipPath, buildClipsPath } from '@/features/clips/utils';
import {
  buildCollectionPath,
  buildCollectionsPath,
} from '@/features/collections/utils';
import { buildSpeakerPath, buildSpeakersPath } from '@/features/speakers/utils';
import { buildTalkPath, buildTalksPath } from '@/features/talks/utils';
import { buildTopicPath, buildTopicsPath } from '@/features/topics/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';

const staticRoutes: MetadataRoute.Sitemap = [
  { priority: 1, url: site.url },
  { changeFrequency: 'weekly', url: buildAbsoluteUrl(buildTalksPath()) },
  { changeFrequency: 'monthly', url: buildAbsoluteUrl(buildSpeakersPath()) },
  {
    changeFrequency: 'monthly',
    url: buildAbsoluteUrl(buildCollectionsPath()),
  },
  { changeFrequency: 'weekly', url: buildAbsoluteUrl(buildTopicsPath()) },
  { changeFrequency: 'weekly', url: buildAbsoluteUrl(buildClipsPath()) },
  { changeFrequency: 'yearly', url: buildAbsoluteUrl('/about') },
  { changeFrequency: 'yearly', url: buildAbsoluteUrl('/ai') },
  { changeFrequency: 'yearly', url: buildAbsoluteUrl('/beliefs') },
];

function toEntries<T extends { updatedAt: number }>(
  rows: T[],
  changeFrequency: 'monthly' | 'weekly',
  buildPath: (row: T) => string
): MetadataRoute.Sitemap {
  return rows.map((row) => ({
    changeFrequency,
    lastModified: new Date(row.updatedAt),
    url: buildAbsoluteUrl(buildPath(row)),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [talks, speakers, collections, topics, clips] = await Promise.all([
    fetchQuery(api.talks.listTalkSlugs, {}),
    fetchQuery(api.speakers.listSpeakerSlugs, {}),
    fetchQuery(api.collections.listCollectionSlugs, {}),
    fetchQuery(api.topics.listTopicSlugs, {}),
    fetchQuery(api.clips.listClipSlugs, {}),
  ]);

  return [
    ...staticRoutes,
    ...toEntries(talks, 'weekly', ({ speakerSlug, talkSlug }) =>
      buildTalkPath({ slug: talkSlug, speaker: { slug: speakerSlug } })
    ),
    ...toEntries(speakers, 'monthly', buildSpeakerPath),
    ...toEntries(collections, 'monthly', buildCollectionPath),
    ...toEntries(topics, 'weekly', buildTopicPath),
    ...toEntries(clips, 'weekly', buildClipPath),
  ];
}
