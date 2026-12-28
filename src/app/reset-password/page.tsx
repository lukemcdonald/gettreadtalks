import type { Metadata } from 'next';

import { ResetPasswordContent } from '@/app/reset-password/_components/reset-password-content';
import { AuthPageLayout } from '@/components/layouts';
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
    <AuthPageLayout
      description="Choose a new password for your account."
      title="Reset password"
    >
      <ResetPasswordContent searchParams={searchParams} />
    </AuthPageLayout>
  );
}
