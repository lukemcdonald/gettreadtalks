'use client';

import { useCompleteChangeEmail } from '@convex-dev/auth/methods/email-password/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { api } from '@/convex/_generated/api';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';
import { formatAuthError } from '@/services/auth/config';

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
      error={
        state.status === 'error' ? formatAuthError(state.userError) : undefined
      }
      restartHref="/account"
      restartLabel="Back to your account"
    />
  );
}
