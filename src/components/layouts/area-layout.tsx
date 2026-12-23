'use client';

import type { ReactNode } from 'react';

import { AreaLayoutView } from '@/components/layouts/area-layout-view';
import { useIsAdmin } from '@/features/users/hooks/use-is-admin';

export function AreaLayout({ children }: { children: ReactNode }) {
  const isAdmin = useIsAdmin();

  return <AreaLayoutView isAdmin={isAdmin}>{children}</AreaLayoutView>;
}
