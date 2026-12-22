'use client';

import { useCompleteSignUpWithEmailPassword } from '@convex-dev/auth/methods/email-password/react';
import { useEffect } from 'react';

import { api } from '@/convex/_generated/api';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';
import { takeSignUpRedirect } from '@/features/users/utils';
import { track, waitForAnalytics } from '@/services/analytics';

export function CompleteSignUp({ emailCode }: { emailCode: string }) {
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode });

  useEffect(() => {
    if (state.status !== 'complete') {
      return;
    }

    void (async () => {
      await waitForAnalytics(track('signed_up'));
      // Full reload so server components read the new auth cookies.
      window.location.assign(takeSignUpRedirect());
    })();
  }, [state.status]);

  return (
    <EmailLinkStatus
      restartHref="/register"
      restartLabel="Sign up again"
      userError={state.status === 'error' ? state.userError : undefined}
    />
  );
}
