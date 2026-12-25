import type { SearchPageParams } from '@/app/search/_components/search-page-results';
import type { Metadata } from 'next';

import { Suspense } from 'react';

import { SearchPageResults } from '@/app/search/_components/search-page-results';
import { CenteredLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { SearchInput } from '@/components/ui';
import { buildSearchPath } from '@/features/search/utils';
import { buildPageMetadata } from '@/lib/metadata';

// fallow-ignore-next-line unused-export
export const ensureStatic = 'shell';

export const metadata: Metadata = buildPageMetadata({
  canonical: buildSearchPath(),
  description:
    'Search published talks, speakers, topics, collections, and clips.',
  title: 'Search',
});

interface SearchPageProps {
  searchParams: Promise<SearchPageParams>;
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <CenteredLayout
      content={
        <>
          <Suspense fallback={null}>
            <SearchInput
              label="Search"
              placeholder="Search talks, speakers, topics, and more"
            />
          </Suspense>
          <Suspense fallback={null}>
            <SearchPageResults searchParams={searchParams} />
          </Suspense>
        </>
      }
      header={
        <PageHeader
          description="Search published talks, speakers, topics, collections, and clips."
          size="lg"
          title="Search"
        />
      }
      maxWidth="wide"
    />
  );
}
