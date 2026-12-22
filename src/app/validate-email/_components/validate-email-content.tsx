import { redirect } from 'next/navigation';

import { CompleteSignUp } from '@/features/users/components/complete-sign-up';

interface ValidateEmailContentProps {
  searchParams: Promise<{ code?: string }>;
}

export async function ValidateEmailContent({
  searchParams,
}: ValidateEmailContentProps) {
  const { code } = await searchParams;

  if (!code) {
    redirect('/');
  }

  return <CompleteSignUp emailCode={code} />;
}
