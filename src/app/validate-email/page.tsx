import type { Metadata } from 'next';

import { ValidateEmailContent } from '@/app/validate-email/_components/validate-email-content';
import { AuthPageLayout } from '@/components/layouts';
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
    <AuthPageLayout
      description="Finishing your sign-up."
      title="Confirm your email"
    >
      <ValidateEmailContent searchParams={searchParams} />
    </AuthPageLayout>
  );
}
