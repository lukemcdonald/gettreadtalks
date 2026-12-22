import { redirect } from 'next/navigation';

import { CompleteEmailChange } from '@/features/users/components/complete-email-change';

interface ConfirmEmailChangeContentProps {
  searchParams: Promise<{ code?: string }>;
}

export async function ConfirmEmailChangeContent({
  searchParams,
}: ConfirmEmailChangeContentProps) {
  const { code } = await searchParams;

  if (!code) {
    redirect('/');
  }

  return <CompleteEmailChange emailCode={code} />;
}
