import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { MANAGE_PATH } from '@/lib/entities/paths';
import { resolveLoginRedirect } from '@/services/auth/login-redirect';
import { requireAdminUser } from '@/services/auth/server';

interface AdminGateProps {
  children: ReactNode;
  fallback?: ReactNode;
}

async function AdminGateContent({ children }: { children: ReactNode }) {
  await requireAdminUser(await resolveLoginRedirect(MANAGE_PATH));

  return children;
}

export function AdminGate({ children, fallback = null }: AdminGateProps) {
  return (
    <Suspense fallback={fallback}>
      <AdminGateContent>{children}</AdminGateContent>
    </Suspense>
  );
}
