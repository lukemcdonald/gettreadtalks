'use client';

import { useCompleteChangeEmail } from '@convex-dev/auth/methods/email-password/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { api } from '@/convex/_generated/api';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';

export function CompleteEmailChange({ emailCode }: { emailCode: string }) {
  const router = useRouter();
  const state = useCompleteChangeEmail(api.auth, { emailCode });

  useEffect(() => {
    if (state.status === 'complete') {
      router.replace('/account');
    }
  }, [router, state.status]);

  return (
    <EmailLinkStatus
      restartHref="/account"
      restartLabel="Back to your account"
      userError={state.status === 'error' ? state.userError : undefined}
    />
  );
}
