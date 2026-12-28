import type { Metadata } from 'next';

import { ConfirmEmailChangeContent } from '@/app/confirm-email-change/_components/confirm-email-change-content';
import { AuthPageLayout } from '@/components/layouts';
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
    <AuthPageLayout
      description="Finishing your email change."
      title="Confirm your new email"
    >
      <ConfirmEmailChangeContent searchParams={searchParams} />
    </AuthPageLayout>
  );
}
