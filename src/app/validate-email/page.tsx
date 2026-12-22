import type { Metadata } from 'next';

import { Suspense } from 'react';

import { ValidateEmailContent } from '@/app/validate-email/_components/validate-email-content';
import { SidebarsLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui';
import { PRIVATE_ROBOTS } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
};

interface ValidateEmailPageProps {
  searchParams: Promise<{ code?: string }>;
}

export default function ValidateEmailPage({
  searchParams,
}: ValidateEmailPageProps) {
  return (
    <SidebarsLayout
      content={
        <Card className="m-auto w-full max-w-lg p-8">
          <Suspense>
            <ValidateEmailContent searchParams={searchParams} />
          </Suspense>
        </Card>
      }
      leftSidebar={
        <PageHeader
          description="Finishing your sign-up."
          title="Confirm your email"
        />
      }
      rightSidebar={<slot />}
    />
  );
}
