import { redirect } from 'next/navigation';

import { ResetPasswordForm } from '@/features/users/components/reset-password-form';

interface ResetPasswordContentProps {
  searchParams: Promise<{ code?: string }>;
}

export async function ResetPasswordContent({
  searchParams,
}: ResetPasswordContentProps) {
  const { code } = await searchParams;

  if (!code) {
    redirect('/forgot-password');
  }

  return <ResetPasswordForm emailCode={code} />;
}
