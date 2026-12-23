import type { Metadata } from 'next';

import { Suspense } from 'react';

import { ConnectContent } from '@/app/connect/_components/connect-content';
import { SidebarsLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { ConsentCardSkeleton } from '@/features/mcp/components/consent-card-view';
import { PRIVATE_ROBOTS } from '@/lib/metadata';
import { UserGate } from '@/services/auth/user-gate';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
  title: 'Connect an agent',
};

interface ConnectPageProps {
  searchParams: Promise<{ request?: string }>;
}

export default function ConnectPage({ searchParams }: ConnectPageProps) {
  return (
    <SidebarsLayout
      content={
        <div className="m-auto flex w-full justify-center">
          <UserGate fallback={<ConsentCardSkeleton />}>
            <Suspense fallback={<ConsentCardSkeleton />}>
              <ConnectContent searchParams={searchParams} />
            </Suspense>
          </UserGate>
        </div>
      }
      leftSidebar={
        <PageHeader
          description="An AI agent is asking to use your TREAD Talks account."
          title="Connect an agent"
        />
      }
      rightSidebar={<slot />}
    />
  );
}
