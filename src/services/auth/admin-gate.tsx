import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { requireAdminUser } from '@/services/auth/server';

interface AdminGateProps {
  children: ReactNode;
  fallback?: ReactNode;
  redirect?: string;
}

async function AdminGateContent({
  children,
  redirect,
}: {
  children: ReactNode;
  redirect?: string;
}) {
  await requireAdminUser(redirect);

  return children;
}

export function AdminGate({
  children,
  fallback = null,
  redirect,
}: AdminGateProps) {
  return (
    <Suspense fallback={fallback}>
      <AdminGateContent redirect={redirect}>{children}</AdminGateContent>
    </Suspense>
  );
}
