import type { CollectionsSearchParams } from '@/app/collections/_components/collections-results';
import type { Metadata } from 'next';

import { Suspense } from 'react';

import { CollectionsResults } from '@/app/collections/_components/collections-results';
import { CollectionsSidebar } from '@/app/collections/_components/collections-sidebar';
import { SidebarLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { SidebarFiltersSkeleton } from '@/components/skeletons';
import { CollectionsListSkeleton } from '@/features/collections/components/collections-list-skeleton';
import { loadCollections } from '@/features/collections/queries/load-collections';
import { buildCollectionsPath } from '@/features/collections/utils';
import { buildPageMetadata } from '@/lib/metadata';

// fallow-ignore-next-line unused-export
export const ensureStatic = 'shell';

export const metadata: Metadata = buildPageMetadata({
  canonical: buildCollectionsPath(),
  description:
    'Explore curated talk series from TREAD Talks. Each collection covers one topic or book of the Bible from faithful ministers of the Gospel.',
  title: 'Collections',
});

interface CollectionsPageProps {
  searchParams: Promise<CollectionsSearchParams>;
}

export default async function CollectionsPage({
  searchParams,
}: CollectionsPageProps) {
  const { speakers } = await loadCollections();

  return (
    <SidebarLayout
      content={
        <Suspense fallback={<CollectionsListSkeleton />}>
          <CollectionsResults searchParams={searchParams} />
        </Suspense>
      }
      header={
        <PageHeader
          description="Each series includes talks given by one or more speakers on the same topic or book of the Bible."
          size="lg"
          title="Collections"
        />
      }
      sidebar={
        <Suspense fallback={<SidebarFiltersSkeleton fieldCount={2} />}>
          <CollectionsSidebar speakers={speakers} />
        </Suspense>
      }
      sidebarSticky
    />
  );
}
