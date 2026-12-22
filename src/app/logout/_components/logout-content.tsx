'use client';

import type { Route } from 'next';

import { useAuthActions } from '@convex-dev/auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { track, waitForAnalytics } from '@/services/analytics';
import { captureException } from '@/services/errors';
import { getSafeRedirect } from '@/utils';

export function LogoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signOut } = useAuthActions();

  const redirectTo = getSafeRedirect(searchParams.get('redirect'), '/');

  useEffect(() => {
    const handleLogout = async () => {
      try {
        await signOut();
        await waitForAnalytics(track('signed_out'));
      } catch (error) {
        captureException(error, {
          fingerprint: ['auth', 'signOut'],
        });
      }

      router.push(redirectTo as Route);
    };

    handleLogout();
  }, [redirectTo, router, signOut]);

  return null;
}
