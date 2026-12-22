import type { Metadata } from 'next';

import { Suspense } from 'react';

import { ConfirmEmailChangeContent } from '@/app/confirm-email-change/_components/confirm-email-change-content';
import { SidebarsLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui';
import { PRIVATE_ROBOTS } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
};

interface ConfirmEmailChangePageProps {
  searchParams: Promise<{ code?: string }>;
}

export default function ConfirmEmailChangePage({
  searchParams,
}: ConfirmEmailChangePageProps) {
  return (
    <SidebarsLayout
      content={
        <Card className="m-auto w-full max-w-lg p-8">
          <Suspense>
            <ConfirmEmailChangeContent searchParams={searchParams} />
          </Suspense>
        </Card>
      }
      leftSidebar={
        <PageHeader
          description="Finishing your email change."
          title="Confirm your new email"
        />
      }
      rightSidebar={<slot />}
    />
  );
}
