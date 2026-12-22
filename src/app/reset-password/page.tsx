import type { Metadata } from 'next';

import { Suspense } from 'react';

import { ResetPasswordContent } from '@/app/reset-password/_components/reset-password-content';
import { SidebarsLayout } from '@/components/layouts';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui';
import { PRIVATE_ROBOTS } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
};

interface ResetPasswordPageProps {
  searchParams: Promise<{ code?: string }>;
}

export default function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  return (
    <SidebarsLayout
      content={
        <Card className="m-auto w-full max-w-lg p-8">
          <Suspense>
            <ResetPasswordContent searchParams={searchParams} />
          </Suspense>
        </Card>
      }
      leftSidebar={
        <PageHeader
          description="Choose a new password for your account."
          title="Reset password"
        />
      }
      rightSidebar={<slot />}
    />
  );
}
