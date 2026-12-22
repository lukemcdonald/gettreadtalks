'use client';

import { useCompleteSignUpWithEmailPassword } from '@convex-dev/auth/methods/email-password/react';
import { useEffect } from 'react';

import { api } from '@/convex/_generated/api';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';
import { track, waitForAnalytics } from '@/services/analytics';
import { formatAuthError } from '@/services/auth/config';

export function CompleteSignUp({ emailCode }: { emailCode: string }) {
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode });

  useEffect(() => {
    if (state.status !== 'complete') {
      return;
    }

    void (async () => {
      await waitForAnalytics(track('signed_up'));
      // Full reload so server components read the new auth cookies.
      window.location.assign('/account');
    })();
  }, [state.status]);

  return (
    <EmailLinkStatus
      error={
        state.status === 'error' ? formatAuthError(state.userError) : undefined
      }
      restartHref="/register"
      restartLabel="Sign up again"
    />
  );
}
