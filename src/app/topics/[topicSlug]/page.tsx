import type { TopicTalksSearchParams } from '@/app/topics/[topicSlug]/_components/topic-talks';
import type { Metadata } from 'next';

import { Suspense } from 'react';

import { TopicPageContent } from '@/app/topics/[topicSlug]/_components/topic-page-content';
import { TopicPageSkeleton } from '@/app/topics/[topicSlug]/_components/topic-page-skeleton';
import { formatTopicDescription } from '@/app/topics/[topicSlug]/_components/topic-talks-description';
import { loadTopicBySlug } from '@/features/topics/queries/load-topic-by-slug';
import { buildTopicPath } from '@/features/topics/utils';
import { buildPageMetadata } from '@/lib/metadata';

// fallow-ignore-next-line unused-export
export const ensureStatic = 'shell';

interface TopicPageProps {
  params: Promise<{
    topicSlug: string;
  }>;
  searchParams: Promise<TopicTalksSearchParams>;
}

export async function generateMetadata({
  params,
}: TopicPageProps): Promise<Metadata> {
  const { topicSlug } = await params;
  const topicResult = await loadTopicBySlug({ slug: topicSlug });

  if (!topicResult) {
    return {};
  }

  const { topic, totalTalks } = topicResult;

  return buildPageMetadata({
    canonical: buildTopicPath(topic),
    description: formatTopicDescription(
      topic.description,
      totalTalks,
      topic.title
    ),
    hasGeneratedShareImage: true,
    title: topic.title,
  });
}

export default function TopicPage({ params, searchParams }: TopicPageProps) {
  return (
    <Suspense fallback={<TopicPageSkeleton />}>
      <TopicPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
