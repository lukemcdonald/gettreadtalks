import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { ACCOUNT_PATH } from '@/lib/entities/paths';
import { resolveLoginRedirect } from '@/services/auth/login-redirect';
import { requireCurrentUser } from '@/services/auth/server';

interface UserGateProps {
  children: ReactNode;
  fallback?: ReactNode;
}

async function UserGateContent({ children }: { children: ReactNode }) {
  await requireCurrentUser(await resolveLoginRedirect(ACCOUNT_PATH));

  return children;
}

export function UserGate({ children, fallback = null }: UserGateProps) {
  return (
    <Suspense fallback={fallback}>
      <UserGateContent>{children}</UserGateContent>
    </Suspense>
  );
}
