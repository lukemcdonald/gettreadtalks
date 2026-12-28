import type { TopicTalksSearchParams } from '@/app/topics/[topicSlug]/_components/topic-talks';

import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import {
  TopicHeaderSkeleton,
  TopicSidebarSkeleton,
} from '@/app/topics/[topicSlug]/_components/topic-page-skeleton';
import { TopicSidebar } from '@/app/topics/[topicSlug]/_components/topic-sidebar';
import { TopicTalks } from '@/app/topics/[topicSlug]/_components/topic-talks';
import { formatTopicDescription } from '@/app/topics/[topicSlug]/_components/topic-talks-description';
import { AdminActionsGroup } from '@/components/admin-actions-group';
import { ArchiveBackLink } from '@/components/archive-back-link';
import { JsonLd } from '@/components/json-ld';
import { SidebarLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { TalksListSkeleton } from '@/features/talks/components/talks-list-skeleton';
import { buildTalkItemListJsonLd } from '@/features/talks/utils';
import { loadTopicBySlug } from '@/features/topics/queries/load-topic-by-slug';
import { buildTopicPath, buildTopicsPath } from '@/features/topics/utils';
import { buildBreadcrumbJsonLd } from '@/lib/json-ld';

interface TopicPageContentProps {
  params: Promise<{
    topicSlug: string;
  }>;
  searchParams: Promise<TopicTalksSearchParams>;
}

async function TopicHeader({ topicSlug }: { topicSlug: string }) {
  const topicResult = await loadTopicBySlug({ slug: topicSlug });

  if (!topicResult) {
    notFound();
  }

  const { talks, topic, totalTalks } = topicResult;
  const description = formatTopicDescription(topic.description, totalTalks);
  const segments = [
    { href: buildTopicsPath(), label: 'Topics' },
    { href: buildTopicPath(topic), label: topic.title },
  ];

  return (
    <>
      <JsonLd data={buildBreadcrumbJsonLd(segments)} />
      <JsonLd
        data={buildTalkItemListJsonLd({
          description: topic.description,
          path: buildTopicPath(topic),
          talks,
          title: topic.title,
        })}
      />
      <ArchiveBackLink href={buildTopicsPath()} label="Topics" />
      <PageHeader description={description} size="lg" title={topic.title} />
    </>
  );
}

async function TopicActions({ topicSlug }: { topicSlug: string }) {
  const topicResult = await loadTopicBySlug({ slug: topicSlug });

  if (!topicResult) {
    return null;
  }

  return <AdminActionsGroup entity="topics" id={topicResult.topic._id} />;
}

export async function TopicPageContent({
  params,
  searchParams,
}: TopicPageContentProps) {
  const { topicSlug } = await params;

  return (
    <SidebarLayout
      content={
        <Suspense fallback={<TalksListSkeleton />}>
          <TopicTalks searchParams={searchParams} topicSlug={topicSlug} />
        </Suspense>
      }
      header={
        <Suspense fallback={<TopicHeaderSkeleton />}>
          <TopicHeader topicSlug={topicSlug} />
        </Suspense>
      }
      render={<article />}
      sidebar={
        <div className="flex flex-col gap-8">
          <Suspense fallback={null}>
            <TopicActions topicSlug={topicSlug} />
          </Suspense>
          <Suspense fallback={<TopicSidebarSkeleton />}>
            <TopicSidebar topicSlug={topicSlug} />
          </Suspense>
        </div>
      }
      sidebarSticky
    />
  );
}
